const el=selector=>document.querySelector(selector)
const page=el('#page'),date=el('#date'),mode=el('#mode')
const icons={
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  lines:'M9 5h12M9 12h9M9 19h12M3 5h1M3 12h1M3 19h1',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  settings:'m9 4 1-2h4l1 2 2 1 2-.3 2 3.5-1.5 2v3.6l1.5 2-2 3.5-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.5 1.5-2v-3.6L3 8.2l2-3.5L7 5Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18',
  spark:'M10 4Q9 13 2 14q7 1 8 8 1-7 8-8-7-1-8-10ZM18 2v7m-3.5-3.5h7',
  lock:'M6 10h12q1 0 1 2v7q0 2-2 2H7q-2 0-2-2v-7q0-2 1-2M8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  close:'m6 6 12 12M18 6 6 18',download:'M12 3v12m-5-5 5 5 5-5m-16 7v3h22v-3',
  timer:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  swap:'M3 7h17l-4-4M21 17H4l4 4',eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1',
  bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
  arrow:'M4 12h16m-6-6 6 6-6 6',check:'m5 12 5 5L20 6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  chart:'M4 19v-6m6 6V5m6 14v-9m6 9V3',device:'M2 4h20v13H2zM8 21h8m-4-4v4'
}
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(item=>item.insertAdjacentHTML('afterbegin',icon(item.dataset.icon)))
const esc=value=>String(value??'').replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]))
const fmt=seconds=>{
  const mins=Math.round(seconds/60)
  if (mins<1) return seconds?'<1 分钟':'0 分钟'
  return (mins>=60?Math.floor(mins/60)+' 小时 ':'')+(mins%60?mins%60+' 分钟':'')
}
const clock=timestamp=>new Date(timestamp).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})
const short=day=>day.slice(5).replace('-','/')
const colors=['#248878','#879de9','#a083cf','#f2b35d','#ed8270','#c5cdd2']
const cats=['工作','学习','研究','社交','娱乐','其他']
const names={day:'日报',week:'周报',month:'月报',year:'年报'}
const titles={overview:'今日概览',timeline:'活动时间线',reports:'复盘报告',settings:'偏好设置'}
let state,view,content,activeCat='',query='',generation=0,toastTimer,reportUrl
mode.value=new URLSearchParams(location.search).get('mode')==='live'?'live':'demo'
function notify(message) {
  el('#toast').textContent=message
  el('#toast').hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>el('#toast').hidden=true,4500)
}
async function api(path,body) {
  const url=new URL('/api/'+path,location.origin)
  url.searchParams.set('mode',mode.value)
  if (date.value) url.searchParams.set('date',date.value)
  const response=await fetch(url,{method:body?'POST':'GET',headers:{'X-RE-View':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
  const data=await response.json()
  if (!response.ok) throw Error(data.error)
  return data
}
function landscape() {
  const ridges=[
    'M0 139 61 128 130 107 174 119 230 98 266 97 300 77 329 72 351 54 389 67 423 51 449 60 480 48V200H0Z',
    'M0 170 128 132 187 121 221 125 258 112 299 113 345 93 383 87 440 67 480 84V200H0Z',
    'M0 185 161 164 214 149 273 131 312 126 354 103 394 117 427 116 480 96V200H0Z',
    'M0 190 170 183 222 162 265 162 304 152 341 143 393 136 427 122 480 118V200H0Z',
    'M180 200 274 180 324 174 370 164 427 156 480 138V200Z'
  ]
  const trees=Array.from({length:90},(_,index)=>{
    const left=260+index*2.6,base=184-(left-260)*.19+Math.sin(index*.13)*3
    const height=(4+Math.abs(Math.sin(index*19)*16))*(left-180)/280
    return `<path transform="translate(${left} ${base}) scale(${height/10})" d="M0 -10 -2 -4 -1 -4 -3 0H3L1 -4H2Z" fill="#104f49"/>`
  }).join('')
  return `<svg aria-hidden="true" class="art" viewBox="0 0 480 195" preserveAspectRatio="xMaxYMid slice">
  <defs><linearGradient id="sky" x2="0.3" y2="1"><stop stop-color="#6eb6aa"/><stop offset="0.72" stop-color="#f0edbd"/></linearGradient>
  <linearGradient id="mist"><stop stop-color="#0e554d"/><stop offset=".32" stop-color="#0e554d" stop-opacity=".94"/><stop offset=".77" stop-color="#0e554d" stop-opacity="0"/></linearGradient>
  <filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".68" numOctaves="3" stitchTiles="stitch"/></filter></defs>
  <path fill="url(#sky)" d="M0 0H480V200H0Z"/><circle cx="382" cy="56" r="28" fill="#ffdf95"/>
  ${ridges.map((path,index)=>'<path fill="'+['#a1cbb0','#77b2a2','#498e82','#246d62','#104f49'][index]+'" d="'+path+'"/>').join('')}
  ${trees}
  <path d="M302 48q5 -3 9 2 3 -6 9 -5M336 31q4 -2 7 2 2 -5 7 -4M323 57q3 -2 6 1 2 -4 6 -3" stroke="#20594e" fill="none" stroke-width="1.6"/>
  <rect width="480" height="200" fill="url(#mist)"/><rect width="480" height="200" filter="url(#paper)" opacity=".105"/></svg>`
}
function metric(title,value,unit,subtitle,glyph) {
  return `<section class="metric"><span>${icon(glyph)}${title}</span><b>${value}<small>${unit}</small></b><p>${subtitle}</p></section>`
}
function hero(record) {
  const percent=Math.round(record.focus/record.goal*100)
  const mins=Math.round(record.focus/60)
  return `<div class="hero"><section class="focus">${landscape()}<div><span>${icon('target')}专注时长</span>
    <b>${Math.floor(mins/60)}<small>小时</small>${mins%60}<small>分钟</small></b>
    <p>目标 ${fmt(record.goal)} <em>${percent}%</em></p>
    <div class="track"><i style="width:${Math.min(percent,100)}%"></i></div></div></section>
    <section class="stats">
      ${metric('活跃时长',fmt(record.total).replace(/(小时|分钟)/g,'<small>$1</small>'),' ',record.devices.length+' 台设备有记录','timer')}
      ${metric('窗口切换',record.switches,'次','每小时 '+record.rate+' 次','swap')}
      ${metric('最长连续投入',Math.round(record.longest/60),'分钟',record.blocks.length+' 段达到专注门槛','bolt')}
    </section></div>`
}
function rhythm(record) {
  const used=record.hourly.map((parts,hour)=>parts.some(Boolean)?hour:-1).filter(hour=>hour>=0)
  const first=Math.min(7,...used),last=Math.max(22,...used)
  const bars=record.hourly.slice(first,last+1).map((parts,index)=>{
    const hour=first+index
    const text=parts.map((seconds,idx)=>seconds?cats[idx]+' '+fmt(seconds):'').filter(Boolean).join('\n')
    return `<div class="column" title="${hour}:00&#10;${esc(text||'无记录')}"><div>${parts.map((seconds,idx)=>seconds?`<i style="height:${seconds/36}%;background:${colors[idx]}"></i>`:'').join('')}</div><small>${String(hour).padStart(2,'0')}</small></div>`
  }).join('')
  return `<section><div class="row"><h2>活动节奏</h2><a href="#timeline">查看时间线 ${icon('arrow')}</a></div>
  <div class="chart"><div class="yaxis"><span>60 分</span><span>45</span><span>30</span><span>15</span><span>0</span></div><div class="bars">${bars}</div></div>
  <div class="legend">${cats.map((name,index)=>`<span>${dot(index)}${name}</span>`).join('')}</div></section>`
}
const dot=index=>`<i class="dot" style="background:${colors[index]}"></i>`
function ring(record) {
  let offset=0
  const arcs=record.categories.map(([,seconds],index)=>{
    const size=seconds/record.total*100
    const arc=`<circle cx="60" cy="60" r="50" pathLength="100" stroke="${colors[index]}" stroke-width="14" stroke-dasharray="${Math.max(0,size-.65)} 100" stroke-dashoffset="-${offset}" fill="none"/>`
    offset+=size
    return arc
  }).join('')
  return `<section><div class="row"><h2>时间分布</h2><span class="muted">按分类</span></div>
    <div class="donut"><div class="circle"><svg viewBox="0 0 120 120" aria-hidden="true">${arcs}</svg>
    <div><b>${(record.total/3600).toFixed(1)}</b><span>活跃小时</span></div></div>
    <div class="catlist">${record.categories.map(([name,seconds],index)=>`<button data-cat="${name}"><span>${dot(index)}${name}</span><strong>${Math.round(seconds/record.total*100)}%</strong></button>`).join('')}</div></div></section>`
}
function ranking(record,key) {
  return record[key].slice(0,8).map(([name,seconds],index)=>`<div class="rank"><span title="${esc(name)}">${esc(name)}</span><div><i style="width:${100*seconds/record[key][0][1]}%;background:${colors[index%6]}"></i></div><strong>${fmt(seconds)}</strong></div>`).join('')||'<p>没有匹配的记录。</p>'
}
function overview() {
  const {record,notes,trend,web}=content
  const notices=[]
  if (!web) notices.push('暂无网页来源，请安装官方浏览器扩展。')
  if (record.missingAfk.length) notices.push('部分设备缺少离开记录，活跃时长可能偏高。')
  if (record.overlap) notices.push('已去除 '+fmt(record.overlap)+' 的设备重叠。')
  const max=Math.max(...trend.map(day=>day.total),1)
  return (notices.length?'<p class="notice">'+notices.join(' ')+'</p>':'')+hero(record)+
    `<div class="grid">${rhythm(record)}${ring(record)}</div>
    <div class="grid"><section><div class="row"><h2>时间去向</h2><div class="tabs">${[['apps','应用'],['projects','项目'],['sites','网站'],['devices','设备']].map(([key,title],index)=>`<button class="${index?'':'selected'}" data-rank="${key}">${title}</button>`).join('')}</div></div><div id="ranking">${ranking(record,'apps')}</div></section>
    <section><div class="row"><h2>复盘速览</h2><span class="muted">本地分析</span></div>${notes.map((text,index)=>`<div class="note"><i>${icon(['eye','bolt','chart'][index])}</i><div><strong>${['客观记录','效率教练','成长观察'][index]}</strong><p>${esc(text)}</p></div></div>`).join('')}</section></div>
    <section><div class="row"><h2>近七天趋势</h2><span class="muted">深色为专注时长</span></div><div class="trend">${trend.map(item=>`<button data-day="${item.day}" title="活跃 ${fmt(item.total)} · 专注 ${fmt(item.focus)}"><b>${Math.round(item.focus/60)} 分</b><div style="height:${90*item.total/max}px"><i style="height:${item.focus/Math.max(1,item.total)*100}%"></i></div>${short(item.day)}</button>`).join('')}</div></section>
    <details><summary>这些数字如何计算？</summary><p>连续 60 秒没有鼠标、键盘输入或明显画面变化时暂停计时。屏保和锁屏直接暂停。未安装检测组件的旧记录沿用 ActivityWatch 离开状态。同项目或同一类工作、学习、研究连续满 ${state.cfg.focusMin} 分钟计入专注，间隔超过 15 秒中断。窗口标题、应用、设备或前台标签变化计为切换，应用切换 ${record.appSwitches} 次。转入社交或娱乐的候选分心共 ${record.interruptions} 次，可能包含工作沟通。跨设备同时活跃时保留最近激活的窗口。</p></details>`
}
function rowsHtml() {
  const rows=content.record.rows.filter(row=>(!activeCat||row.category===activeCat)&&[row.title,row.app,row.url,row.search,row.project,row.device].join(' ').toLowerCase().includes(query.toLowerCase()))
  return '<p>'+rows.length+' 段活动 · '+fmt(rows.reduce((sum,row)=>sum+(row.end-row.start)/1000,0))+'</p>'+rows.map(row=>`<div class="entry"><time>${clock(row.start)} – ${clock(row.end)}<small>${fmt((row.end-row.start)/1000)}</small></time>
   <div><strong>${esc(row.title||row.app)}</strong><p>${esc(row.app)} · ${esc(row.device)} · ${esc(row.project)}</p>
   ${row.url?'<p>'+esc(row.url)+'</p>':''}${row.search?'<p>搜索词 · '+esc(row.search)+'</p>':''}</div>
   <span>${dot(cats.indexOf(row.category))}${row.category}</span></div>`).join('')
}
function timeline() {
  return `<section><div class="filters"><label>${icon('search')}<input id="query" value="${esc(query)}" placeholder="搜索应用、文档标题、网址、项目" aria-label="搜索活动"></label><select id="filter" aria-label="分类"><option value="">全部分类</option>${cats.map(name=>'<option '+(name===activeCat?'selected':'')+'>'+name+'</option>').join('')}</select></div>
  <div id="entries">${rowsHtml()}</div></section>`
}
function reports() {
  return `<section><h2>生成复盘</h2><p>按所选日期所在的自然周期汇总，手动生成只保存到本地。${mode.value==='demo'?'模拟报告不会调用 AI 或推送。':state.cfg.ai?'已启用 AI 分析。':'使用本地规则。'}</p>
  <div class="actions">${Object.entries(names).map(([kind,name])=>`<button class="secondary" data-kind="${kind}">${icon('book')}生成${name}</button>`).join('')}</div></section>
  <section><div class="row"><h2>已保存的报告</h2><a href="#settings">自动复盘 ${state.cfg.auto?'已开启':'未开启'} ${icon('right')}</a></div>
  ${state.reports.map(name=>`<button data-read="${name}" class="saved">${icon('book')}${names[name.replace('demo-','').split('-')[0]]} · ${name.slice(-13,-3)} ${icon('right')}</button>`).join('')||'<p>还没有报告，选择上方任一周期即可生成。</p>'}</section>`
}
function preferences() {
  const {cfg,services,status}=state
  const toggle=(name,title,enabled=true)=>`<label class="toggle"><input type="checkbox" name="${name}" ${cfg[name]?'checked':''} ${mode.value==='demo'||!enabled?'disabled':''}>${title}${enabled?'':'（未配置）'}</label>`
  return `<form id="prefs"><section><h2>统计规则</h2>
    <p>保存后的规则同时用于模拟和本机数据，重新查看历史时也会套用新规则。</p>
    <div class="fields"><label>每日专注目标（分钟）<input required type="number" name="goal" min="1" max="1440" value="${cfg.goal}"></label><label>连续专注门槛（分钟）<input required type="number" name="focusMin" min="1" max="180" value="${cfg.focusMin}"></label></div>
    <label>项目关键词<textarea rows="4" name="projects">${esc(cfg.projects)}</textarea></label>
    <label>分类规则<textarea rows="6" name="rules">${esc(cfg.rules)}</textarea></label>
    <p>每行按“名称 = 关键词,关键词”填写。按顺序匹配应用、标题、网址路径或搜索词。分类可用工作、学习、研究、社交、娱乐、其他。</p>
    <label>排除关键词<textarea rows="2" name="exclude">${esc(cfg.exclude)}</textarea></label><p>排除仅影响 RE:VIEW。原始记录请在 ActivityWatch 中管理。</p></section>
    <section><h2>自动复盘</h2>${mode.value==='demo'?'<p>切换到本机数据后可以开启定时任务和外部服务。</p>':''}
    <label>每天生成时间<input required name="time" type="time" value="${cfg.time}"></label>
    ${toggle('auto','自动生成日报，周日、月末和年末追加相应总结')}
    ${toggle('ai','使用 AI 分类和复盘',services.ai)}
    ${toggle('push','定时生成后推送至所有已配置的渠道',services.webhook||services.notion)}
    <p>在项目根目录将 .env.example 另存为 .env，填写需要的服务并重启。AI 会接收待分类的应用名和汇总指标。推送正文包含应用和项目名。仅在一台设备上开启自动推送。</p>
    <p>${esc(status.note)}</p></section><button class="primary" type="submit">保存设置</button></form>
    <section><h2>接入 ActivityWatch</h2><p>在 Windows 双击 Start-Recording.cmd，或在 Mac 上运行 ActivityWatch。浏览器需要另装扩展。停止记录请从托盘退出 ActivityWatch。</p>
    <div class="actions"><a href="https://chromewebstore.google.com/detail/nglaklhklhcoonedhgnpgddginnjdadi" target="_blank" rel="noreferrer">Chrome / Edge 扩展</a><a href="https://addons.mozilla.org/firefox/addon/aw-watcher-web/" target="_blank" rel="noreferrer">Firefox 扩展</a><a href="https://docs.activitywatch.net/en/latest/syncing.html" target="_blank" rel="noreferrer">跨设备同步指南</a></div></section>`
}
function empty(error) {
  return `<section class="empty">${icon('device')}<h2>${error?'暂未连接采集端':'当天没有活动记录'}</h2><p>${error?esc(error)+' Windows 可双击 Start-Recording.cmd。':'可切换日期查看记录，或等待采集端写入新活动。'}</p><div class="actions"><button data-retry class="primary">重新读取</button><a href="#settings">查看接入说明</a></div></section>`
}
async function render(quiet=false) {
  const request=++generation
  view=Object.hasOwn(titles,location.hash.slice(1))?location.hash.slice(1):'overview'
  document.querySelectorAll('header a').forEach(item=>item.classList.toggle('active',item.hash==='#'+view))
  el('#toolbar').hidden=view==='settings'
  el('#generate').hidden=view==='reports'
  el('#source').classList.toggle('live',mode.value==='live')
  if (!quiet) page.innerHTML='<p>正在读取…</p>'
  try {
    const info=await api('state')
    if (request!==generation) return
    state=info
    if (!date.value) date.value=info.today
    date.max=info.today
    el('[data-move="1"]').disabled=date.value>=date.max
    const selected=new Date(date.value+'T12:00:00')
    el('#dateText').textContent=short(date.value).replace('/',' 月 ')+' 日 · '+selected.toLocaleDateString('zh-CN',{weekday:'short'})
    if (date.value.slice(0,4)!==info.today.slice(0,4)) el('#dateText').textContent=date.value
    el('#title').textContent=view==='overview'&&date.value!==info.today?'每日概览':titles[view]
    el('#foot').textContent=mode.value==='demo'?'模拟数据 · 未读取本机活动':'数据来自 ActivityWatch · '+date.value
    if (view==='settings') page.innerHTML=preferences()
    else if (view==='reports') page.innerHTML=reports()
    else {
      const data=await api('overview')
      if (request!==generation) return
      content=data
      page.innerHTML=!data.record.total?empty():view==='timeline'?timeline():overview()
    }
  } catch(error) {if (request===generation) page.innerHTML=empty(error.message)}
}
function showReport({name,body,messages}) {
  el('#file').textContent=name
  el('#report').innerHTML=body.split('\n').map(line=>{
    const match=line.match(/^(#{1,3}) (.*)/)
    if (match) return '<h'+match[1].length+'>'+esc(match[2])+'</h'+match[1].length+'>'
    return line?'<p>'+esc(line.replace(/\\([\\`*_{}[\]()<>#!|])/g,'$1'))+'</p>':''
  }).join('')
  if (reportUrl) URL.revokeObjectURL(reportUrl)
  reportUrl=URL.createObjectURL(new Blob([body],{type:'text/markdown'}))
  el('#download').href=reportUrl
  el('#download').download=name
  if (messages?.length) el('#report').insertAdjacentHTML('afterbegin','<p class="notice">'+esc(messages.join(' · '))+'</p>')
  el('#reader').showModal()
  el('#reader').scrollTop=0
}
async function generate(kind,button) {
  const html=button.innerHTML
  button.disabled=true
  button.textContent='生成中…'
  try {
    const report=await api('generate',{kind})
    showReport(report)
    if (view==='reports'||state.cfg.ai) render(true)
  } catch(error) {notify(error.message)}
  finally {button.innerHTML=html;button.disabled=false}
}
el('#generate').onclick=event=>generate('day',event.currentTarget)
el('#close').onclick=()=>el('#reader').close()
mode.onchange=()=>{
  history.replaceState(null,'','?mode='+mode.value+location.hash)
  query=activeCat=''
  render()
}
date.onchange=()=>render()
document.addEventListener('click',async event=>{
  const button=event.target.closest('button')
  if (!button) return
  const data=button.dataset
  if (data.move) {date.stepUp(Number(data.move));render()}
  if (data.day) {date.value=data.day;render()}
  if (data.cat) {activeCat=data.cat;query='';location.hash='timeline'}
  if (data.rank) {
    document.querySelectorAll('[data-rank]').forEach(item=>item.classList.toggle('selected',item===button))
    el('#ranking').innerHTML=ranking(content.record,data.rank)
  }
  if (data.kind) generate(data.kind,button)
  if (data.read) {
    try {showReport(await api('read?name='+encodeURIComponent(data.read)))}
    catch(error){notify(error.message)}
  }
  if (data.retry!==undefined) render()
})
page.oninput=event=>{
  if (event.target.id==='query'||event.target.id==='filter') {
    query=el('#query').value
    activeCat=el('#filter').value
    el('#entries').innerHTML=rowsHtml()
  }
}
page.onsubmit=async event=>{
  event.preventDefault()
  const form=event.target
  const values=Object.fromEntries(new FormData(form))
  for (const key of ['goal','focusMin']) values[key]=Number(values[key])
  for (const key of ['auto','ai','push']) values[key]=form.elements[key].checked
  try {await api('settings',values);notify('设置已保存');render(true)}
  catch(error) {notify(error.message)}
}
window.onhashchange=()=>{window.scrollTo(0,0);render()}
setInterval(()=>{if (view==='overview'&&mode.value==='live'&&!document.hidden&&!el('#reader').open) render(true)},60000)
render()
