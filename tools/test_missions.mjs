// Test the shipped objective and checkpoint logic without a WebGL renderer.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const window={};
for(const id of ['missions','circle','courier'])runInNewContext(readFileSync('js/village/'+id+'.js','utf8'),{window});
const m=window.KubachiMissions;
const data={highland:{hour:13},silver:0,dance:0,records:[],farm:{}};
const story=window.KubachiStory(data,()=>{},()=>{});
const stage=()=>story.steps().findIndex(s=>!s[2]);
const active=()=>m.goal(data,stage(),0,false);
assert.equal(active().at,0);
story.action('order');
assert.equal(active().at,17);
story.action('find',story.q.signs.join(''));
assert.equal(active().at,15,'point at the start, not the finish');
data.records[1]=17;
assert.equal(active().at,2);
story.action('clasp');
assert.equal(active().at,0);
data.pattern=true;
story.action('prank',2);
assert.equal(active().at,16);
story.action('dance',4);
assert.equal(active().action,'campaign');
story.action('end','cover');
assert.equal(active(),null);
assert.equal(data.silver,480);
assert(!story.action('end','joke'));
assert.equal(data.silver,480);
const h=data.highland;
h.focus='case1';data.cases={open:[null,{found:0}]};
assert.equal(active().at,16);
data.cases.open[1].found=1;
assert.equal(m.goal(JSON.parse(JSON.stringify(data)),stage(),0,false).at,2);
assert.equal(m.goal(data,1,0,true).at,17);
data.cases.open[1].found=3;
assert.equal(active().at,null);
assert.equal(m.casePay({mistakes:2}),110);
assert.equal(m.casePay({mistakes:12}),60);
h.focus='free';assert.equal(m.goal(data,1,1,false),null);
h.focus='forge';assert.equal(active().action,'business');
h.metal=1;assert.equal(active().action,'forge');
h.orders=1;assert.equal(active().action,'sell');
assert.equal(m.orderPay({rep:0,skill:1},true),915);
h.focus='cargo';assert.equal(m.goal(data,5,2,false).at,5);
assert.equal(m.boxPay(1,false),420);assert.equal(m.boxPay(2,true),90);
for(let i=0;i<60;i++){
  const pair=m.challenge(4),missing=m.challenge(8);
  assert.equal(new Set(pair.seen).size,2);
  assert.deepEqual(pair.answer,pair.seen);
  assert.equal(new Set([...missing.answer,...missing.seen]).size,3);
}
assert.equal(m.courses.length,11);
assert.equal(m.courses.length,m.footPay.length);
for(const [i,course] of m.courses.entries()){
  assert.equal(course.tasks.length,2);
  assert.equal(course.route.length,3);
  assert(course.route.every(n=>Number.isInteger(n)&&n>=0&&n<18));
  for(const task of course.tasks){
    assert(m.cues[task]);
    if(['beat','memory','recall'].includes(task))continue;
    const run={tasks:[task],leg:0,hold:0};
    assert(!m.checkpoint(run,1,6,false,1));
    assert(m.checkpoint(run,1.01,task==='quiet'?2:0,true,0));
  }
  assert.equal(m.medal({elapsed:course.par-.5,misses:0},course),80);
  assert.equal(m.medal({elapsed:course.par+1,misses:1},course),0);
}
const job=window.KubachiCourier.jobs[0];
assert.equal(m.racePay(job,1,0).total,job.reward+135);
assert.equal(m.racePay(job,1,2).care,45);
assert.equal(m.racePay(job,99,17).total,job.reward);
console.log('OK · eight stages, restored clues, shared goals, deliveries, crafting, eleven courses, bonuses');
