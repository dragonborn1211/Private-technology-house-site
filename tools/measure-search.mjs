// Offline comparison of equal observation windows. Never sends requests or writes private data to this project.
import { readFileSync, writeFileSync, mkdirSync, existsSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
export const questions = JSON.parse(readFileSync(new URL('./search-data/questions.json', import.meta.url)));
const index = new Map(questions.map(q => [q.id, q]));
export const panel = createHash('sha256').update(JSON.stringify(questions)).digest('hex');
const services = ['ChatGPT Search', 'Алиса AI', 'Gemini', 'Perplexity'];
const flags = ['mention', 'link', 'recommendation'];
const windows = ['base', 'current'];
const day = 86400000;
export const na = 'NOT_MEASURED';

function stamp(d) {
  const t = Date.parse(d);
  assert(/^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(t) && iso(t) === d, 'Use real YYYY-MM-DD dates');
  return t;
}
const iso = t => new Date(t).toISOString().slice(0, 10);
const ratio = (x, y) => y > 0 && typeof x === 'number' ? x / y : na;
const delta = (a, b) => typeof a === 'number' && typeof b === 'number' ? b - a : na;
const distinct = (set, key) => {
  assert(!set.has(key), 'Duplicate record: ' + key);
  set.add(key);
};
function checkWindows(plan) {
  assert(plan.panel === panel, 'Question panel changed. Start a new series.');
  assert(Number.isInteger(plan.repeats) && plan.repeats >= 1 && plan.repeats <= 10);
  const [a, b, c, d] = [plan.base.start, plan.base.end, plan.current.start, plan.current.end].map(stamp);
  assert(b >= a && c > b && d - c === b - a, 'Intervals must be equal, ordered and non-overlapping');
  assert(index.size === questions.length && index.size >= 40 && index.size <= 60);
  assert(new Set(questions.map(q => q.query)).size === questions.length);
  return (b - a) / day + 1;
}

// Blank = no observation. A missing CRM value must never count as a confirmed zero.
export function visibility(plan, rows) {
  checkWindows(plan);
  const seen = new Set(), groups = new Map(), findings = [], skipped = [];
  function group(platform, cluster, language, region, brand) {
    const key = JSON.stringify([platform, cluster, language, region, brand]);
    if (!groups.has(key)) {
      const blank = () => ({attempts:0, valid:0, invalid:0, offline:0, mention:0, link:0, recommendation:0});
      groups.set(key, { platform, cluster, language, region, brand, expected:0, base:blank(), current:blank() });
    }
    return groups.get(key);
  }
  const buckets = (s,q) => [group(s,'*','*','*','*'), group(s,q.cluster,'*','*','*'),
    group(s,q.cluster,q.language,q.region,q.brand ? 'brand':'generic')];
  for (const service of services) for (const q of questions)
    for (const g of buckets(service, q)) g.expected += plan.repeats;
  for (const row of rows) {
    const q = index.get(row.id);
    assert(q && services.includes(row.platform) && windows.includes(row.window), 'Unknown question, platform or interval');
    assert(Number.isInteger(row.repeat) && row.repeat > 0 && row.repeat <= plan.repeats);
    assert(row.query===q.query && row.language===q.language && row.region===q.region, 'Question or segment changed');
    assert(['search','offline'].includes(row.mode) && ['valid','invalid','skipped'].includes(row.status));
    distinct(seen, [row.window,row.platform,row.id,row.repeat,row.mode].join('|'));
    const w=plan[row.window];
    if(row.status!=='skipped' || row.date) assert(stamp(row.date)>=stamp(w.start) && stamp(row.date)<=stamp(w.end),'Date outside interval');
    if(row.status==='valid') for(const flag of flags) assert(typeof row[flag]==='boolean', 'Use one boolean per flag');
    if(row.mode==='search' && row.status==='valid' && row.link) {
      assert(Array.isArray(row.sources) && row.sources.some(s=>{
        try { const u=new URL(s);return u.protocol==='https:' && ['privatechouse.ru','www.privatechouse.ru'].includes(u.hostname); }
        catch {return false;}
      }),'Link flag needs a PTH source URL');
    }
    if (row.mode==='search' && row.status==='valid' && row.errors?.length)
      findings.push({platform:row.platform, id:row.id, window:row.window, repeat:row.repeat, action:'Сверить ошибку с фактом на '+q.url+' и повторить запрос в новой сессии.'});
    if (row.mode==='search' && row.status==='valid' && row.mention && !row.link)
      findings.push({platform:row.platform,id:row.id,window:row.window,repeat:row.repeat,action:'Проверить, есть ли доступный первоисточник и прямая ссылка на доказательство на '+q.url+'.'});
    for(const g of buckets(row.platform,q)){
      const stats=g[row.window];
      if(row.status==='skipped') continue;
      if(row.mode==='offline'){stats.offline++;continue;}
      stats.attempts++;
      if(row.status==='invalid'){stats.invalid++;continue;}
      stats.valid++;
      for(const f of flags) if(row[f]) stats[f]++;
    }
  }
  for(const service of services) for(const q of questions) for(const window of windows)
    for(let i=1;i<=plan.repeats;i++) if(!seen.has([window,service,q.id,i,'search'].join('|')))
      skipped.push([window,service,q.id,i]);
  for(const g of groups.values()){
    const [a,b]=[g.base,g.current];
    for(const t of [a,b]){
      t.skipped=g.expected-t.attempts;
      t.coverage=ratio(t.valid,g.expected);
      for(const f of flags)t[f+'Rate']=ratio(t[f],t.valid);
    }
    g.changePP={};
    for(const f of flags) {
      const d=delta(a[f+'Rate'],b[f+'Rate']);
      g.changePP[f]=d===na ? na : Math.round(d*10000)/100;
    }
    g.comparable=[a,b].every(t=>t.valid===g.expected);
  }
  return {groups:[...groups.values()],findings,missingRecords:skipped};
}

const channels = {
  GSC:['indexed','excluded','errors','impressions','clicks','position'],
  Webmaster:['indexed','excluded','errors','impressions','clicks','position'],
  'GSC-AI':['impressions','clicks'],
  'Webmaster-AI':['impressions','clicks'],
  Metrika:['organicVisits','aiReferrals','entrances','caseOpens','serviceClicks','ctaClicks','channelChoices','messengerClicks','forms'],
  CRM:['confirmedEnquiries']
};
const dimensions=['page','cluster','brand','device','region','language'];
export function compare(plan, records) {
  const days=checkWindows(plan), seen=new Set(), results=new Map();
  for(const r of records){
    assert(Object.hasOwn(channels,r.source) && windows.includes(r.window),'Unknown source or window');
    assert(dimensions.every(k=>typeof r[k]==='string' && r[k].length), 'Fill each segment. Use * for totals.');
    assert(r.page==='*'||/^\/[a-z0-9/-]*$/.test(r.page),'Only clean website paths are supported');
    assert(Number.isInteger(r.days) && r.days>=0 && r.days<=days,'Invalid number of days covered');
    const range=plan[r.window];
    assert(r.start===range.start && r.end===range.end, 'Export interval differs from plan');
    const k=JSON.stringify(dimensions.map(d=>r[d]));
    distinct(seen,[r.source,r.window,k].join('|'));
    if(!results.has(k))results.set(k,{segment:Object.fromEntries(dimensions.map(d=>[d,r[d]])),sources:{},actions:[]});
    const result=results.get(k);
    const values={};
    for(const metric of Object.keys(r.values)){
      const v=r.values[metric];
      assert(channels[r.source].includes(metric),'Unknown metric for '+r.source+': '+metric);
      assert(v===null || r.days>0 && Number.isFinite(v) && v>=0 && (metric==='position'||Number.isInteger(v)),'Use a measured number or null');
      values[metric]=v??na;
    }
    if(channels[r.source].includes('clicks')){
      if(Number.isFinite(values.impressions)&&Number.isFinite(values.clicks))assert(values.clicks<=values.impressions,'Clicks exceed impressions');
      values.ctr=ratio(values.clicks,values.impressions);
      if(r.window==='current' && values.impressions>0 && values.clicks===0)
        result.actions.push(r.source+' — сопоставить запрос со сниппетом страницы. После правки сравнить CTR за равный период.');
    }
    const source=result.sources[r.source]??={};
    source[r.window]={values,days:r.days,note:r.note||''};
  }
  for(const result of results.values()){
    for(const source of Object.values(result.sources)) {
      const a=source.base,b=source.current;
      source.changes={};
      for(const m of new Set([...Object.keys(a?.values||{}),...Object.keys(b?.values||{})])) {
        const d=a?.days===days && b?.days===days ? delta(a.values[m],b.values[m]) : na;
        source.changes[m]=m==='ctr'&&d!==na ? Math.round(d*10000)/100 : d;
      }
    }
    const m=result.sources.Metrika?.current,crm=result.sources.CRM?.current;
    if(m?.values.entrances>0){
      if(m.values.ctaClicks===0) result.actions.push('Проверить видимость и работу CTA на устройстве сегмента. Повторно измерить клики.');
      if(crm?.values.confirmedEnquiries===0 && crm.days===days && m.days===days)
        result.actions.push('Входы без подтверждённых обращений. Сверить путь до CRM и атрибуцию, повторить замер.');
      else if(!Number.isFinite(crm?.values.confirmedEnquiries)||crm.days!==days)
        result.actions.push('Связь с заявками не измерена полностью. Согласовать выгрузку CRM с тем же периодом и сегментом.');
    }
  }
  return [...results.values()];
}

const fmt=v=>typeof v==='number' ? String(+v.toFixed(3)) : na;
const pct=v=>typeof v==='number'?fmt(v*100)+'%':na;
function render(plan, ai, data) {
  const line=v=>String(v).replace(/[|\r\n]/g,' ').replace(/[<>]/g,'');
  const out=['# '+(plan.test?'TEST DATA · ':'')+'PTH · Ежемесячный отчёт',
    '', 'База '+plan.base.start+' — '+plan.base.end+'. Сравнение '+plan.current.start+' — '+plan.current.end+'.',
    '','## Ответы с поиском','',
    'В колонках с долями приведены база, текущий период и изменение в процентных пунктах. Уровень покрытия зависит от числа валидных ответов. Строки со звёздочкой охватывают все группы платформы.',
    '','|Платформа и сегмент|База · попытки / валидные / пропуски|Сейчас · попытки / валидные / пропуски|Покрытие|Упоминания|Ссылки|Рекомендации|',
    '|---|---|---|---|---|---|---|'];
  for(const g of ai.groups){
    const show=t=>[t.attempts,t.valid,t.skipped].join('/');
    const name=g.cluster==='*'?'все': [g.cluster,g.language,g.region,g.brand].join(' · ');
    const pair=f=>pct(g.base[f+'Rate'])+' → '+pct(g.current[f+'Rate'])+' · '+fmt(g.changePP[f]);
    out.push('|'+[g.platform+' · '+name,show(g.base),show(g.current),pct(g.base.coverage)+' → '+pct(g.current.coverage),...flags.map(pair)].join('|')+'|');
  }
  out.push('','Только полное покрытие сопоставляют без поправки на состав выборки. Отсутствие наблюдений не означает нулевую видимость. Отдельно в JSON сохранены пропуски, ошибки и число проверок без поиска.',
    '', '## Поисковая аналитика, переходы и подтверждения','',
    '|Сегмент и показатель|База|Текущий период|Изменение|Дней покрытия|Ограничение|','|---|---:|---:|---:|---|---|');
  for(const result of data){
    const label=Object.values(result.segment).join(' · ');
    for(const [ch,s] of Object.entries(result.sources)){
      const a=s.base,b=s.current;
      for(const [key,d] of Object.entries(s.changes)){
        const print=key==='ctr'?pct:fmt;
        out.push('|'+[ch+' · '+line(label)+' · '+key,print(a?.values[key]),print(b?.values[key]),fmt(d)+(key==='ctr'&&d!==na?' п.п.':''),(a?.days??0)+' → '+(b?.days??0),line([a?.note,b?.note].filter(Boolean).join(' / '))].join('|')+'|');
      }
    }
  }
  for(const ch of Object.keys(channels))if(!data.some(r=>r.sources[ch]))
    out.push('|'+ch+'|'+na+'|'+na+'|'+na+'|0 → 0|Нет выгрузки|');
  out.push('','## Что проверить','');
  for(const r of data)for(const text of r.actions)out.push('- '+line(Object.values(r.segment).join(' · '))+' — '+text);
  for(const a of ai.findings)out.push('- '+a.platform+' · '+a.id+' · '+a.window+' · '+a.repeat+' — '+a.action);
  if(!ai.findings.length&&!data.some(r=>r.actions.length))
    out.push('Автоматических сигналов по доступным данным нет. Проверьте полноту каждого источника перед выводами.');
  return out.join('\n')+'\n';
}

function outside(dir) {
  const path=resolve(dir);
  let ancestor=path;
  while(!existsSync(ancestor))ancestor=dirname(ancestor);
  const actual=resolve(realpathSync(ancestor),relative(ancestor,path));
  const rel=relative(root,actual);
  assert(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep),'Keep reports outside the repository');
  for(let p=actual;dirname(p)!==p;p=dirname(p))assert(!existsSync(resolve(p,'.git')),'Choose a directory outside any Git checkout');
  return actual;
}
const put=(dir,file,data,flag='w')=>writeFileSync(resolve(dir,file),typeof data==='string'?data:JSON.stringify(data,null,2)+'\n',{flag,mode:0o600});
const get=(dir,file)=>JSON.parse(readFileSync(resolve(dir,file),'utf8').replace(/^\uFEFF/,''));
export function init(dir,end=iso(Date.now()-day),repeats=2) {
  dir=outside(dir);
  const t=stamp(end);
  const plan={panel,repeats,test:false,base:{start:iso(t-55*day),end:iso(t-28*day)},current:{start:iso(t-27*day),end}};
  checkWindows(plan);
  const rows=[], records=[];
  for(const window of windows){
    for(const platform of services)for(const q of questions)for(let repeat=1;repeat<=repeats;repeat++){
      rows.push({window,platform,mode:'search',date:'',id:q.id,query:q.query,language:q.language,region:q.region,
        repeat,status:'skipped',mention:null,link:null,recommendation:null,errors:[],competitors:[],sources:[],notes:''});
    }
    for(const [source,fields] of Object.entries(channels))
      records.push({window,...plan[window],source,...Object.fromEntries(dimensions.map(k=>[k,'*'])),days:0,
        values:Object.fromEntries(fields.map(k=>[k,null])),note:'Нет данных'});
  }
  mkdirSync(dir,{recursive:true});
  for(const file of ['plan.json','responses.json','metrics.json'])assert(!existsSync(resolve(dir,file)),'Use an empty folder');
  put(dir,'plan.json',plan,'wx');put(dir,'responses.json',rows,'wx');put(dir,'metrics.json',records,'wx');
}
export function report(dir) {
  dir=outside(dir);
  const plan=get(dir,'plan.json'), ai=visibility(plan,get(dir,'responses.json')), data=compare(plan,get(dir,'metrics.json'));
  put(dir,'monthly.json',{plan,ai,data});
  put(dir,'monthly.md',render(plan,ai,data));
  return {test:plan.test,segments:data.length,searchGroups:ai.groups.length};
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [op,dir,end,repeats]=process.argv.slice(2);
  assert(dir&&['init','report'].includes(op),'init <private-dir> [YYYY-MM-DD] [repeats] or report <private-dir>');
  if(op==='init')init(dir,end,repeats?Number(repeats):2);
  else console.log(report(dir));
}
