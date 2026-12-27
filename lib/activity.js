export const categories = ['工作','学习','研究','社交','娱乐','其他']
export const defaults = {
  goal: 180, focusMin: 25, time: '22:30', auto: false, ai: false, push: false,
  projects: 'RE:VIEW = re:view,re-view,dayscope,时光复盘\n个人知识库 = obsidian,知识库',
  rules: '研究 = arxiv.org,scholar.google,论文\n学习 = coursera,慕课,教程\n工作 = figma,cursor,code.exe,visual studio code,github.com\n社交 = wechat,微信,slack,telegram\n娱乐 = bilibili,netflix,steam',
  exclude: '1password,keepass,bitwarden,密码管理器,private browsing,无痕模式,inprivate'
}
export const pad = value => String(value).padStart(2,'0')
export function dayKey(value = new Date()) {
  const date = new Date(value)
  return [date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-')
}
export function shift(day, count) {
  const date = new Date(day+'T12:00:00')
  date.setDate(date.getDate()+count)
  return dayKey(date)
}
export function validDay(day) {
  return /^20\d\d-\d\d-\d\d$/.test(day) && dayKey(day+'T12:00:00') === day
}
export function range(day, kind) {
  const first = new Date(day+'T12:00:00')
  const next = new Date(first)
  if (kind === 'week') {
    first.setDate(first.getDate()-(first.getDay()+6)%7)
    next.setTime(first.getTime())
    next.setDate(next.getDate()+7)
  } else if (kind === 'month') {
    first.setDate(1)
    next.setMonth(next.getMonth()+1,1)
  } else if (kind === 'year') {
    first.setMonth(0,1)
    next.setFullYear(next.getFullYear()+1,0,1)
  } else next.setDate(next.getDate()+1)
  return {start:dayKey(first), end:shift(dayKey(next),-1)}
}
export function settings(input) {
  const cfg = {...defaults}
  for (const key of Object.keys(cfg)) {
    if (!(key in input)) continue
    const value = input[key]
    if (typeof value !== typeof cfg[key] || String(value).length>6000) throw Error('配置格式错误')
    cfg[key] = value
  }
  if (![cfg.goal,cfg.focusMin].every(Number.isInteger) || cfg.goal<1 || cfg.goal>1440 ||
    cfg.focusMin<1 || cfg.focusMin>180 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(cfg.time)) throw Error('目标、专注门槛或时间超出范围')
  for (const key of ['projects','rules']) {
    for (const line of cfg[key].split('\n').filter(line=>line.trim())) {
      const [name,...terms] = line.split('=')
      if (!name.trim() || !words(terms.join('=')).length || (key==='rules' && !categories.includes(name.trim()))) throw Error('请按「名称 = 关键词,关键词」填写，分类使用现有六类')
    }
  }
  return cfg
}
const words = value=>value.toLowerCase().split(/[,，\n]/).map(term=>term.trim()).filter(Boolean)
function matcher(value) {
  const entries = value.split('\n').filter(line=>line.trim()).map(line=>{
    const [name,...terms] = line.split('=')
    return [name.trim(),words(terms.join('='))]
  })
  return text=>entries.find(([,terms])=>terms.some(term=>text.includes(term)))?.[0]
}
function webInfo(raw) {
  try {
    const url = new URL(raw)
    if (!['http:','https:'].includes(url.protocol)) return {}
    const host = url.hostname.replace(/^www\./,'')
    const param = /(^|\.)baidu\.com$/.test(host)?'wd':/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|sogou\.com|search\.yahoo\.com)$/.test(host)?'q':''
    const search = param && url.searchParams.get(host.endsWith('sogou.com')?'query':host.endsWith('yahoo.com')?'p':param)
    return {host,url:(url.origin+url.pathname).slice(0,512),search:search?.slice(0,180)||''}
  } catch { return {} }
}
function browser(app) {
  return /chrome|chromium|msedge|microsoft edge|firefox|safari|brave|vivaldi|opera|^arc$|zen browser/i.test(app)
}
function webMatches(app, bucket) {
  const family = /firefox|zen browser/i.test(app)?'firefox':/safari/i.test(app)?'safari':'chrome'
  if (/firefox|safari/i.test(bucket)) return bucket.toLowerCase().includes(family)
  if (/chrome|edge|brave|chromium/i.test(bucket)) return family==='chrome'
  return true
}
function append(rows,row) {
  const last = rows.at(-1)
  if (last && last.end===row.start && ['device','app','title','url','search','category','project'].every(key=>row[key]===last[key])) {
    last.end = row.end
  } else rows.push(row)
}
export function intervals(buckets,day,cfg,labels={}) {
  const begin = +new Date(day+'T00:00:00')
  const finish = +new Date(shift(day,1)+'T00:00:00')
  const category = matcher(cfg.rules), project = matcher(cfg.projects), exclude = words(cfg.exclude)
  const devices = new Map(), points = []
  for (const bucket of buckets) {
    const {id,type,events} = bucket
    const device = id.split('-synced-from-')[1] || bucket.hostname || '本机'
    if (!devices.has(device)) devices.set(device,{windows:[],web:[],afk:[],presence:[],requiresAfk:false})
    const group = devices.get(device)
    const kind = {'currentwindow':'windows','web.tab.current':'web','afkstatus':'afk','re.view.presence':'presence'}[type]
    if (!kind) continue
    if (kind==='afk') group.requiresAfk=true
    for (const event of events) {
      const time=Date.parse(event.timestamp)
      const start=Math.max(time,begin), end=Math.min(time+Math.round(event.duration*1000),finish)
      if (!(end>start) || !event.data) continue
      const entry={time,data:event.data,id,device}
      const queue=group[kind]
      points.push({at:start,add:true,queue,entry},{at:end,add:false,queue,entry})
    }
  }
  points.sort((left,right)=>left.at-right.at)
  const rows=[]
  let previous=begin,overlap=0
  for (const point of points) {
    if (point.at>previous) {
      let winner,tab,count=0
      for (const group of devices.values()) {
        const window=group.windows.at(-1)
        if (!window || /(?:\.scr|^lockapp\.exe|^logonui\.exe|^screensaverengine(?:\.app)?)$/i.test(window.data.app)) continue
        const presence=group.presence.at(-1)?.data.active
        if (presence===false || (presence!==true && group.requiresAfk && group.afk.at(-1)?.data.status!=='not-afk')) continue
        count++
        if (winner && winner.time>=window.time) continue
        winner=window
        const app=String(window.data.app||'')
        tab=browser(app)?group.web.findLast(item=>webMatches(app,item.id)):null
      }
      if (count>1) overlap+=(point.at-previous)/1000
      if (winner) {
        const app=String(winner.data.app||'未知').slice(0,100)
        const title=String(tab?.data.title||winner.data.title||'').slice(0,320)
        const web=webInfo(tab?.data.url)
        const text=[app,title,winner.data.title,web.url,web.search].join(' ').toLowerCase()
        if (!exclude.some(term=>text.includes(term)) && !tab?.data.incognito) {
          const rule=category(text)
          const label=Object.hasOwn(labels,app)?labels[app]:null
          const fallback=categories.includes(label)?label:'其他'
          append(rows,{start:previous,end:point.at,device:winner.device,app,title,...web,
            category:rule||fallback, project:project(text)||'未分配'})
        }
      }
    }
    previous=point.at
    const {queue,entry}=point
    if (point.add) {
      queue.push(entry)
      if (queue.length>1) queue.sort((left,right)=>left.time-right.time)
    } else queue.splice(queue.indexOf(entry),1)
  }
  const missingAfk=[...devices].filter(([,group])=>!group.requiresAfk).map(([device])=>device)
  return {rows,overlap,missingAfk}
}
export function ranked(items) {
  return [...items].sort((left,right)=>right[1]-left[1])
}
export function summarize(rows,cfg) {
  const categoriesMap=new Map(categories.map(name=>[name,0]))
  const apps=new Map(),projects=new Map(),sites=new Map(),devices=new Map()
  const hourly=Array.from({length:24},()=>categories.map(()=>0))
  const blocks=[]
  let total=0,switches=0,appSwitches=0,interruptions=0,focus=0,longest=0,previous,block
  function close() {
    if (!block) return
    longest=Math.max(longest,block.seconds)
    if (block.seconds>=cfg.focusMin*60) {
      blocks.push(block)
      focus+=block.seconds
    }
    block=null
  }
  for (const row of rows) {
    const seconds=(row.end-row.start)/1000
    total+=seconds
    for (const [map,key] of [[categoriesMap,row.category],[apps,row.app],[projects,row.project],[sites,row.host],[devices,row.device]]) {
      if (key) map.set(key,(map.get(key)||0)+seconds)
    }
    let cursor=row.start
    while (cursor<row.end) {
      const date=new Date(cursor),hour=date.getHours()
      const next=Math.min(row.end,cursor+3600000-(date.getMinutes()*60+date.getSeconds())*1000-date.getMilliseconds())
      hourly[hour][categories.indexOf(row.category)]+=(next-cursor)/1000
      cursor=next
    }
    const adjacent=previous && row.start-previous.end<=15000
    if (adjacent) {
      if (row.app!==previous.app) appSwitches++
      if (['device','app','title','url','search'].some(key=>row[key]!==previous[key])) switches++
    }
    const productive=['工作','学习','研究'].includes(row.category)
    const context=row.project==='未分配'?row.category:row.project
    if (block && adjacent && ['娱乐','社交'].includes(row.category)) interruptions++
    if (!adjacent || !productive || block?.context!==context) close()
    if (productive) {
      block??={context,start:row.start,seconds:0}
      block.seconds+=seconds
      block.end=row.end
    }
    previous=row
  }
  close()
  return {total,focus,switches,appSwitches,interruptions,longest,blocks,goal:cfg.goal*60,
    rate:total?Math.round(switches*3600/total*10)/10:0,hourly,categories:[...categoriesMap],
    apps:ranked(apps),projects:ranked(projects),sites:ranked(sites),devices:ranked(devices)}
}
export async function activitySource(port=5600) {
  async function get(path) {
    const response=await fetch('http://127.0.0.1:'+port+'/api/0/'+path,{signal:AbortSignal.timeout(12000),redirect:'error'})
    if (!response.ok) throw Error('ActivityWatch HTTP '+response.status)
    return response.json()
  }
  const all=await get('buckets/')
  const buckets=Object.entries(all).filter(([,bucket])=>['currentwindow','afkstatus','web.tab.current','re.view.presence'].includes(bucket.type))
    .map(([id,{type,hostname}])=>({id,type,hostname}))
  const localWindows=[...new Set(buckets.filter(bucket=>bucket.type==='currentwindow'&&!bucket.id.includes('-synced-from-')).map(bucket=>bucket.hostname))]
  for (const bucket of buckets) {
    if (bucket.type==='web.tab.current' && (!bucket.hostname || ['unknown','localhost'].includes(bucket.hostname)) && localWindows.length===1) bucket.hostname=localWindows[0]
  }
  return {
    buckets,
    async read(day) {
      const start=new Date(day+'T00:00:00').toISOString(),end=new Date(shift(day,1)+'T00:00:00').toISOString()
      const query=new URLSearchParams({start,end,limit:'-1'})
      return Promise.all(buckets.map(async bucket=>({...bucket,events:await get('buckets/'+encodeURIComponent(bucket.id)+'/events?'+query)})))
    }
  }
}
