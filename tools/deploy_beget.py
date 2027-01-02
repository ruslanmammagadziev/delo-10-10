#!/usr/bin/env python3
"""Publishes the landing page to kubachi-rp.ru (shared hosting, FTP over TLS).

  python3 tools/deploy_beget.py --build DIR   # only assemble the files
  python3 tools/deploy_beget.py               # assemble and upload what changed

Needs BEGET_FTP_HOST, BEGET_FTP_USER, BEGET_FTP_PASSWORD. The FTP account must
open right in the site's public_html. Nothing is ever deleted on the server.
"""
import ftplib, hashlib, io, json, os, shutil, ssl, sys, tempfile
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / 'site'
HOME = 'https://kubachi-rp.ru'
APP = 'https://kubachi-rp.vercel.app'  # the forms need the API, so they stay there
MANIFEST = 'kubachi/land/deploy.json'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def build(out):
    out = Path(out)
    files = ['kubachi/cover-crew.jpg']
    files += [str(p.relative_to(SITE)) for p in (SITE / 'kubachi/land').rglob('*') if p.is_file()]
    files += [f'highland/tour-v2-journey-{r}{x}' for r in ('16x9', '9x16') for x in ('.webp', '.mp4', '-1080.mp4')]
    for f in files:
        (out / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SITE / f, out / f)
    page = (SITE / 'kubachi/index.html').read_text('utf-8')

    def swap(old, new):
        nonlocal page
        if old not in page:
            sys.exit(f'site/kubachi/index.html no longer contains {old!r}: update tools/deploy_beget.py')
        page = page.replace(old, new)
    swap('https://delo-10-10-seven.vercel.app/kubachi/cover-crew.jpg', HOME + '/kubachi/cover-crew.jpg')
    swap('href="/otzyv/"', f'href="{APP}/otzyv/"')
    swap('href="/mesto/"', f'href="{APP}/mesto/"')
    for f in ('style.css', 'site.js'):  # a new address when the file changes, so browsers do not keep the old one
        swap(f'/kubachi/land/{f}"', f'/kubachi/land/{f}?v={digest((out / "kubachi/land" / f).read_bytes())[:8]}"')
    for f in ('kubachi/index.html', 'index.html'):
        (out / f).write_text(page, 'utf-8')


class FTPS(ftplib.FTP_TLS):
    """Reuses the TLS session for transfers: many servers refuse them otherwise."""
    def ntransfercmd(self, cmd, rest=None):
        conn, size = ftplib.FTP.ntransfercmd(self, cmd, rest)
        if self._prot_p:
            conn = self.context.wrap_socket(conn, server_hostname=self.host, session=self.sock.session)
        return conn, size


def connect():
    host, user, password = (os.environ[k].strip() for k in ('BEGET_FTP_HOST', 'BEGET_FTP_USER', 'BEGET_FTP_PASSWORD'))
    host, _, port = host.removeprefix('ftp://').rstrip('/').partition(':')
    context = ssl.create_default_context(cafile=os.environ.get('BEGET_CA'))
    context.maximum_version = ssl.TLSVersion.TLSv1_2  # session reuse above needs 1.2
    ftp = FTPS(context=context, timeout=60)
    ftp.connect(host, int(port or 21))
    ftp.login(user, password)  # switches to TLS first; fails rather than send the password in the clear
    ftp.prot_p()
    return ftp


def deploy(ftp, out):
    root = {n.rsplit('/', 1)[-1] for n in ftp.nlst()}
    if not {'index.html', 'kubachi'} <= root:
        sys.exit('The FTP account does not open in the site folder (no index.html and kubachi/ there). '
                 'Set its directory to the public_html of kubachi-rp.ru.')
    old = io.BytesIO()
    try:
        ftp.retrbinary('RETR ' + MANIFEST, old.write)
        old = json.loads(old.getvalue())
    except ftplib.error_perm as e:
        if not str(e).startswith('550'):
            raise
        old = {}
    new = {str(p.relative_to(out)): digest(p.read_bytes()) for p in sorted(out.rglob('*')) if p.is_file()}
    # pages go last: until then visitors see the old page with its old files
    changed = sorted((f for f in new if old.get(f) != new[f]), key=lambda f: (f.endswith('.html'), f))
    made = set()
    for f in changed:
        parents = [str(p) for p in Path(f).parents if str(p) != '.'][::-1]
        for d in parents:
            if d not in made:
                made.add(d)
                try:
                    ftp.mkd(d)
                except ftplib.error_perm:
                    pass  # already there
        put(ftp, f, (out / f).read_bytes())
        print('uploaded', f, flush=True)
    if changed:
        put(ftp, MANIFEST, json.dumps(new, indent=1).encode())
    print(f'{len(changed)} changed, {len(new) - len(changed)} already up to date')


def put(ftp, name, data):
    """Uploads beside the old file, checks the size, then swaps them."""
    tmp = name + '.new'
    ftp.storbinary('STOR ' + tmp, io.BytesIO(data), blocksize=1 << 16)
    ftp.voidcmd('TYPE I')
    if ftp.size(tmp) != len(data):
        sys.exit(f'{name}: the server received a different size')
    ftp.rename(tmp, name)


if __name__ == '__main__':
    if sys.argv[1:2] == ['--build']:
        build(sys.argv[2])
    else:
        with tempfile.TemporaryDirectory() as d:
            build(d)
            ftp = connect()
            deploy(ftp, Path(d))
            ftp.quit()
