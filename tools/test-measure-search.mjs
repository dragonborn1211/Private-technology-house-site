// TEST DATA only. No network, credentials or commercial exports.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {questions, init, report, visibility, compare, na} from './measure-search.mjs';

const tmp=mkdtempSync(join(tmpdir(),'pth-measure-test-'));
const read=name=>JSON.parse(readFileSync(join(tmp,name+'.json'),'utf8'));
const write=(name,obj)=>writeFileSync(join(tmp,name+'.json'),JSON.stringify(obj));
try {
  assert.throws(()=>init('.'));
  init(tmp,'2026-12-27',2);
  assert.throws(()=>init(tmp));
  const plan=read('plan'), responses=read('responses'), metrics=read('metrics');
  plan.test=true;
  assert.equal(questions.length,48);
  assert.equal(responses.length,48*4*2*2);
  const loaded=report(tmp);
  assert.equal(loaded.segments,1);
  assert(read('monthly').ai.groups.every(g=>g.current.linkRate===na && g.base.skipped===g.expected));
  const entry=(id,repeat,window,yes,link,rec,changes={})=>({
    ...responses.find(r=>r.id===id && r.platform==='Gemini' && r.repeat===repeat && r.window===window),
    status:'valid',date:plan[window].start,mention:yes,link,recommendation:rec,
    sources:link?['https://privatechouse.ru/','https://privatechouse.ru/cases']:[],...changes});
  const real=[entry('Q01',1,'base',true,false,false),entry('Q01',2,'base',false,false,false),
    entry('Q01',1,'current',true,true,true),entry('Q01',2,'current',true,false,false,{errors:['test']}),
    entry('Q02',1,'current',true,true,true,{status:'invalid'}),
    entry('Q02',2,'current',true,true,true,{mode:'offline'})];
  const {groups,findings}=visibility(plan,real);
  const g=groups.find(a=>a.platform==='Gemini'&&a.cluster==='leads'&&a.language==='*');
  assert.equal(g.base.mentionRate,0.5);
  assert.equal(g.current.mentionRate,1);
  assert.equal(g.current.linkRate,0.5);
  assert.equal(g.current.recommendationRate,0.5);
  assert.equal(g.current.attempts,3);
  assert.equal(g.current.invalid,1);
  assert.equal(g.current.skipped,5);
  assert.equal(g.current.offline,1);
  assert.equal(g.current.coverage,0.25);
  assert.equal(g.changePP.mention,50);
  assert.equal(g.comparable,false);
  assert(findings.some(f=>f.action.includes('ошибку')));
  assert(groups.filter(a=>a.platform!=='Gemini').every(g=>g.current.mentionRate===na));
  for (const patch of [{date:'2026-01-01'},{language:'en'},{query:'changed'},{link:2},{sources:['https://privatechouse.ru.example.org/']}])
    assert.throws(()=>visibility(plan,[{...real[2],...patch}]));
  assert.throws(()=>visibility(plan,[...real,real[0]]));
  assert.throws(()=>visibility({...plan,panel:'edited'},real));
  assert.throws(()=>visibility({...plan,current:{...plan.current,end:'2026-12-22'}},real));
  const metric=(source,window,values,changes={})=>({
    ...metrics.find(m=>m.source===source&&m.window===window),values,note:'TEST DATA',days:28,...changes});
  const rows=[metric('GSC','base',{clicks:2,impressions:20}),metric('GSC','current',{clicks:0,impressions:40}),
    metric('Metrika','base',{entrances:4,ctaClicks:1}),metric('Metrika','current',{entrances:35,ctaClicks:0}),
    metric('CRM','current',{confirmedEnquiries:0}),metric('Webmaster','current',{impressions:0,clicks:0})];
  const result=compare(plan,rows)[0];
  assert.equal(result.sources.GSC.changes.ctr,-10);
  assert.equal(result.sources.GSC.changes.impressions,20);
  assert.equal(result.sources.Webmaster.current.values.ctr,na);
  assert.equal(result.sources.CRM.changes.confirmedEnquiries,na);
  assert.equal(result.actions.length,3);
  assert.throws(()=>compare(plan,[...rows,rows[0]]));
  assert.throws(()=>compare(plan,[{...rows[0],start:plan.current.start}]));
  assert.throws(()=>compare(plan,[{...rows[0],values:{clicks:30,impressions:5}}]));
  assert.equal(compare(plan,[rows[0],{...rows[1],days:17}])[0].sources.GSC.changes.clicks,na);
  assert.equal(compare(plan,[rows[0],{...rows[1],device:'mobile'}]).length,2);
  const missing=compare(plan,[rows[3]])[0].actions;
  assert(missing.some(x=>x.includes('не измерена'))&&!missing.some(x=>x.includes('без подтверждённых')));
  write('plan',plan);write('responses',real);write('metrics',rows);
  assert(report(tmp).test);
  assert(readFileSync(join(tmp,'monthly.md'),'utf8').includes('TEST DATA'));
  assert.equal(read('monthly').data[0].sources.GSC.changes.ctr,-10);
  console.log('PASS · synthetic data · 48 questions, 4 providers, valid denominators, segments, deltas, coverage, alerts');
} finally {rmSync(tmp,{recursive:true,force:true});}
