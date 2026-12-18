const $ = id => document.getElementById(id);
const number = n => n.toLocaleString('en-US');
const pct = n => n == null ? '—' : n.toFixed(2) + '%';
const date = d => new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const shift = (d,n) => new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
const period = (a,b) => (a===b ? date(b) : date(a)+' – '+date(b))+' '+b.slice(0,4);
const metrics = {requests:'Requests',errors:'Errors',error_rate_pct:'Error rate'};
const colors = ['#09846c','#e47440','#8063c9'];
const format = (key,n) => n == null ? '—' : ({
  error_rate_pct:pct, cost_usd:v=>'$'+v.toFixed(2), p95_ms:v=>number(v)+' ms'
}[key] || number)(n);
function element(tag,text,host) {
  const node = document.createElement(tag);
  node.textContent = text;
  host.append(node);
  return node;
}
async function api(path,params={}) {
  const res = await fetch('/api/'+path+'?'+new URLSearchParams(params));
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}
let bounds, report, historyRows=[], request=0, sort='errors', direction=-1;

function graph(key,mini=false) {
  const w=mini?120:$('plot').clientWidth, h=mini?52:210;
  const left=mini?2:48, top=mini?4:14, base=h-(mini?2:29);
  const values=historyRows.map(row=>row[key]);
  const max=Math.max(0,...values.filter(v=>v!=null))*1.12 || 1;
  const x=i=>left+(w-left-(mini?2:22))*(i/Math.max(1,values.length-1));
  const y=v=>base-(base-top)*v/max;
  const color=mini?colors[Object.keys(metrics).indexOf(key)]:'#078369';
  const id=mini?key:'main';
  let svg='<svg width="100%" height="100%" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none" aria-hidden="true">'+
    '<defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".21"/><stop offset="1" stop-color="'+color+'" stop-opacity=".01"/></linearGradient></defs>';
  if(!mini){
    const compact=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1});
    for(let i=0;i<=4;i++){
      const v=max*i/4;
      svg+='<path d="M'+left+' '+y(v)+' H'+(w-22)+'" stroke="#e2e9e5" stroke-dasharray="4 4"/><text x="0" y="'+(y(v)+4)+'" fill="#60756e" font-size="11">'+(key==='error_rate_pct'?pct(v):compact.format(v))+'</text>';
    }
    const ticks=Math.min(values.length,w<450?4:7);
    for(let i=0;i<ticks;i++){
      const j=Math.round(i*(values.length-1)/Math.max(ticks-1,1));
      svg+='<text text-anchor="middle" x="'+x(j)+'" y="'+(h-4)+'" fill="#60756e" font-size="11">'+date(historyRows[j].date)+'</text>';
    }
  }
  // Break the line at missing observations, including missing service days.
  let start=0;
  for(let i=0;i<values.length;i++){
    if(values[i]==null){start=i+1;continue}
    if(values[i+1]!=null) continue;
    const line='M'+values.slice(start,i+1).map((v,j)=>x(start+j)+' '+y(v)).join(' L');
    svg+='<path d="'+line+' V'+base+' H'+x(start)+' Z" fill="url(#'+id+')"/><path d="'+line+'" fill="none" stroke="'+color+'" stroke-width="'+(mini?2:2.6)+'" stroke-linejoin="round"/>';
    if(!mini || i===start) svg+='<circle cx="'+x(i)+'" cy="'+y(values[i])+'" r="'+(mini?2:4)+'" fill="'+color+'"/>';
  }
  return svg+'</svg>';
}

function draw(){
  if(!historyRows.length || $('content').hidden) return;
  const key=$('metric').value, plot=$('plot');
  plot.innerHTML=graph(key);
  const tip=element('output','',plot);
  tip.hidden=true;
  let index=historyRows.length-1;
  function show(i){
    index=Math.max(0,Math.min(i,historyRows.length-1));
    tip.textContent=date(historyRows[index].date)+' · '+format(key,historyRows[index][key]);
    tip.hidden=false;
    tip.style.left=(plot.clientWidth-tip.offsetWidth)*index/Math.max(1,historyRows.length-1)+'px';
  }
  plot.tabIndex=0;
  plot.setAttribute('aria-label',metrics[key]+' trend. Use arrow keys to inspect days.');
  plot.onpointermove=e=>show(Math.round((e.clientX-plot.getBoundingClientRect().left-48)*(historyRows.length-1)/(plot.clientWidth-70)));
  plot.onfocus=()=>show(index);
  plot.onpointerleave=plot.onblur=()=>tip.hidden=true;
  plot.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      show(index+(e.key==='ArrowLeft'?-1:1));
    }
  };
}

function cards(){
  $('metrics').replaceChildren();
  for(const [key,name] of Object.entries(metrics)){
    const card=element('div',name,$('metrics'));
    card.className='panel card';
    element('b',format(key,report.totals[key]),card);
    const single=report.filters.from===report.filters.to;
    const prev=historyRows.at(-2)?.[key], current=report.totals[key];
    let caption='Selected period';
    if(single){
      caption='No prior value';
      if(prev!=null && current!=null && (prev || key==='error_rate_pct')){
        const delta=key==='error_rate_pct'?current-prev:100*(current-prev)/prev;
        caption=(delta>0?'↑ ':delta<0?'↓ ':'')+Math.abs(delta).toFixed(2)+(key==='error_rate_pct'?' pp':'%')+' vs previous day';
      }
    }
    element('span',caption,card);
    card.insertAdjacentHTML('beforeend',graph(key,true));
  }
}
function select(name){
  $('service').value=name;
  $('search').value='';
  refresh();
  window.scrollTo(0,0);
}
function insight(data){
  const box=$('insight'), item=data.findings[0];
  box.replaceChildren();
  element('label','Weekly watch',box);
  if(!item){
    element('h2',data.reason || data.skipped.length?'Limited data':'No upward trend',box);
    element('p',data.reason?'Two complete weeks are needed.':'No comparable service had both more errors and a higher error rate.',box);
  }else{
    element('h2',item.service,box);
    element('p',number(item.additionalErrors)+' more errors than the previous week. The error rate rose from '+pct(item.before.error_rate_pct)+' to '+pct(item.after.error_rate_pct)+'.',box);
    for(const [range,stats] of [[data.previous,item.before],[data.current,item.after]]){
      const bar=element('div','',box);
      bar.className='bar';
      element('span',range.from.slice(-2)+'–'+date(range.to),bar);
      element('i','',bar).style.width=100*stats.error_rate_pct/item.after.error_rate_pct+'%';
      element('b',pct(stats.error_rate_pct),bar);
    }
  }
  if(data.skipped.length){
    const info=element('details','',box);
    element('summary',data.skipped.length+' excluded from comparison',info);
    for(const row of data.skipped) element('div',row.service+' · '+row.reason.replaceAll('_',' '),info);
  }
  if(item && !$('service').value) element('button','Inspect '+item.service+' →',box).onclick=()=>select(item.service);
  else if($('service').value) element('button','← All services',box).onclick=()=>select('');
}
function table(){
  if(!report) return;
  const columns={service:'Service',...metrics,p95_ms:'P95 latency',cost_usd:'Cost'};
  const body=document.querySelector('tbody');
  body.replaceChildren();
  $('columns').replaceChildren();
  for(const [key,name] of Object.entries(columns)){
    const th=element('th','',$('columns'));
    if(key===sort) th.setAttribute('aria-sort',direction===1?'ascending':'descending');
    element('button',name+(key===sort?(direction===1?' ↑':' ↓'):''),th).onclick=()=>{
      direction=key===sort?-direction:key==='service'?1:-1;
      sort=key;
      table();
    };
  }
  const rows=report.byService.filter(row=>row.service.includes($('search').value.trim().toLowerCase()));
  rows.sort((a,b)=>direction*(sort==='service'?a.service.localeCompare(b.service):a[sort]-b[sort]));
  for(const row of rows){
    const tr=element('tr','',body);
    for(const key of Object.keys(columns)){
      const td=element('td','',tr);
      if(key==='service') element('button',row.service,td).onclick=()=>select(row.service);
      else td.textContent=format(key,row[key]);
    }
  }
  if(!rows.length) element('td','No matching services',element('tr','',body)).colSpan=6;
}
function failure(error){
  $('status').textContent=error.message+' ';
  element('button','Retry',$('status')).onclick=()=>bounds?refresh():init();
}
async function refresh(){
  const token=++request;
  $('content').hidden=true;
  $('status').textContent='Loading…';
  const custom=$('range').value==='custom';
  $('custom').hidden=!custom;
  const to=custom?$('to').value:bounds.latest;
  const from=custom?$('from').value:shift(to,1-Number($('range').value));
  const params={to};
  if($('service').value) params.service=$('service').value;
  try{
    const [selected,history,watch]=await Promise.all([
      api('usage',{...params,from}),api('usage',params),api('insights',params)
    ]);
    if(token!==request) return;
    report=selected;
    $('period').textContent=period(from,to);
    $('status').textContent='';
    const dates=new Map(history.daily.map(row=>[row.date,row]));
    historyRows=[];
    for(let day=to;day>=bounds.first && historyRows.length<30;day=shift(day,-1)){
      historyRows.unshift(dates.get(day) || {date:day});
    }
    $('history').textContent=period(historyRows[0].date,to)+' · '+($('service').value||'All services');
    if(!report.records) $('status').textContent='No readings for this selection. Try another date or service.';
    else if(report.issues.length) element('button',report.issues.length+' data notes for this selection', $('status')).onclick=()=>$('notes').click();
    $('content').hidden=!report.records;
    if(report.records){cards();draw();insight(watch);table()}
  }catch(error){if(token===request) failure(error)}
}

async function init(){
  try{
    const data=await api('usage');
    bounds=data.available;
    for(const name of data.services) $('service').add(new Option(name,name));
    for(const field of [$('from'),$('to')]){
      field.min=bounds.first;
      field.max=bounds.latest;
      field.value=bounds.latest;
    }
    $('from').value=shift(bounds.latest,-6);
    const descriptions={
      duplicate:'Exact duplicate removed.',normalized:'Service name standardized.',
      conflict:'Two readings retained. Attribution is uncertain.',
      missing_day:'No reading. The trend has a gap.',
      negative_cost:'Negative amount retained as a possible credit.',
      missing_latency:'Latency unavailable. Other measurements retained.'
    };
    $('notes').textContent='Data notes ('+data.issues.length+')';
    for(const issue of data.issues.sort((a,b)=>a.date.localeCompare(b.date))){
      element('p',date(issue.date)+' · '+issue.service+' — '+descriptions[issue.type],$('issues'));
    }
    $('notes').onclick=()=>document.querySelector('dialog').showModal();
    $('close').onclick=()=>document.querySelector('dialog').close();
    $('service').onchange=$('range').onchange=()=>{ $('search').value='';refresh() };
    $('custom').onsubmit=e=>{e.preventDefault();refresh()};
    $('search').oninput=table;
    $('metric').onchange=draw;
    window.addEventListener('resize',draw);
    await refresh();
  }catch(error){failure(error)}
}
init();
