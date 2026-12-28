import http from 'node:http'
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {parseEnv} from 'node:util'
import {activitySource,dayKey,intervals,range,settings,shift,summarize,validDay} from './lib/activity.js'
import {demo} from './lib/demo.js'
import {watchPresence} from './lib/presence.js'
import {aggregate,analyze,classify,due,insights,integrations,kinds,markdown,pushReport} from './lib/reports.js'

const root=fileURLToPath(new URL('.',import.meta.url))
const port=Number(process.env.DAYSCOPE_PORT||47831)
const awPort=Number(process.env.DAYSCOPE_AW_PORT||5600)
const base='http://127.0.0.1:'+port
const home=process.env.RE_VIEW_HOME||root
const dir=process.env.DAYSCOPE_TEST==='1'?join(root,'cache/test-data'):join(home,'data')
const envFile=join(home,'.env')
const env=process.env.DAYSCOPE_TEST==='1'||!existsSync(envFile)?{}:parseEnv(readFileSync(envFile,'utf8'))
const services=integrations(env)
mkdirSync(join(dir,'reports'),{recursive:true,mode:0o700})
function read(name,fallback) {
  return existsSync(join(dir,name))?JSON.parse(readFileSync(join(dir,name),'utf8')):fallback
}
function write(name,value) {
  const path=join(dir,name)
  writeFileSync(path+'.tmp',typeof value==='string'?value:JSON.stringify(value,null,2),{mode:0o600})
  renameSync(path+'.tmp',path)
}
let cfg=settings(read('settings.json',{}))
let labels=read('labels.json',{})
let status=read('status.json',{last:null,note:''})
let busy=false
const reportPattern=/^(demo-)?(day|week|month|year)-20\d\d-\d\d-\d\d\.md$/
const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/mark.svg':'mark.svg','/favicon.ico':'RE-VIEW.ico'}
files['/snapshots.js']='snapshots.js'
const mime={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',ico:'image/x-icon'}
const today=()=>dayKey()
async function connect(sample) {
  if (sample) return {read:demo,buckets:[]}
  const source=await activitySource(awPort)
  if (!source.buckets.some(bucket=>bucket.type==='currentwindow')) throw Error('尚未检测到窗口记录')
  return source
}
async function daily(source,day,detail=false) {
  const raw=await source.read(day)
  const {rows,...quality}=intervals(raw,day,cfg,cfg.ai?labels:{})
  const summary=summarize(rows,cfg)
  const {blocks,hourly,sites,devices,...core}=summary
  const pending=[...new Set(rows.filter(row=>row.category==='其他'&&!Object.hasOwn(labels,row.app)).map(row=>row.app))]
  return {day,...core,...quality,pending,...(detail?{rows,blocks,hourly,sites,devices}:{})}
}
async function series(source,start,end) {
  const result=[]
  for (let day=start;day<=end;day=shift(day,1)) result.push(await daily(source,day))
  return result
}
async function overview(day,sample) {
  const source=await connect(sample)
  const record=await daily(source,day,true)
  const history=await series(source,shift(day,-7),shift(day,-1))
  const trend=[...history.slice(1),record].map(({day,total,focus,switches})=>({day,total,focus,switches}))
  return {record,trend,notes:insights(aggregate([record]),history),web:sample||source.buckets.some(bucket=>bucket.type==='web.tab.current')}
}
async function generate(source,day,kind,sample,scheduled=false) {
  const {start,end:periodEnd}=range(day,kind)
  const end=periodEnd>today()?today():periodEnd
  const name=(sample?'demo-':'')+kind+'-'+start+'.md'
  let records=await series(source,start,end)
  if (!records.some(record=>record.total)) return {empty:true}
  const messages=[]
  const useAI=!sample&&cfg.ai&&services.ai
  if (useAI) {
    const unknown=[...new Set(records.flatMap(record=>record.pending))]
    if (unknown.length) {
      try {
        const more=await classify(env,unknown)
        labels={...labels,...more}
        write('labels.json',labels)
        records=await series(source,start,end)
      } catch {messages.push('AI 分类失败，沿用本地规则')}
    }
  }
  const history=await series(source,shift(start,-7),shift(start,-1))
  const stats=aggregate(records)
  let aiText=''
  if (useAI) {
    try { aiText=await analyze(env,stats,history) }
    catch {messages.push('AI 分析失败，已保存本地复盘')}
  } else if (!sample&&cfg.ai) messages.push('AI 未配置')
  const body=markdown({kind,start,end,stats,history,cfg,aiText,demo:sample})
  write('reports/'+name,body)
  if (scheduled && !sample && cfg.push) {
    const result=await pushReport(env,'RE:VIEW '+kinds[kind]+' '+start,body)
    if (!Object.keys(result).length) messages.push('未配置推送渠道')
    for (const [key,value] of Object.entries(result)) messages.push(key+' '+value)
  }
  return {name,body,messages}
}
async function tick() {
  if (busy||!cfg.auto) return
  const jobs=due(new Date(),cfg.time,status.last)
  if (!jobs.length) return
  busy=true
  try {
    const source=await connect(false)
    for (const {day,list} of jobs) {
      const notes=[]
      for (const kind of list) {
        const key=kind+'-'+day
        if (status.done?.includes(key)) continue
        const result=await generate(source,day,kind,false,true)
        notes.push(kinds[kind]+(result.empty?'无记录':'已保存')+' '+(result.messages||[]).join(' '))
        status.done=[...(status.done||[]),key]
        write('status.json',status)
      }
      status={last:day,note:day+' '+notes.join(' · ')}
      write('status.json',status)
    }
  } catch {
    status.note='未能读取 ActivityWatch，稍后重试'
  } finally {busy=false}
}
async function payload(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw Error()
  let data=''
  request.setEncoding('utf8')
  for await (const part of request) {
    data+=part
    if (data.length>40000) throw Error()
  }
  return JSON.parse(data)
}
const server=http.createServer(async(request,response)=>{
  function send(value,code=200,type='application/json') {
    response.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin',
      'Content-Security-Policy':"default-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
    response.end(type==='application/json'?JSON.stringify(value):value)
  }
  const fail=(message,code=400)=>send({error:message},code)
  try {
    if ('http://'+request.headers.host!==base || (request.headers.origin && request.headers.origin!==base) ||
      (request.method==='POST' && request.headers.origin!==base)) return fail('仅限本机访问',403)
    const {pathname,searchParams}=new URL(request.url,base)
    if (Object.hasOwn(files,pathname)&&request.method==='GET') {
      const file=files[pathname]
      return send(readFileSync(join(root,'web',file)),200,mime[file.split('.').at(-1)])
    }
    if (request.headers['x-re-view']!=='1' && request.headers['x-dayscope']!=='1') return fail('请求来源不正确',403)
    const sample=searchParams.get('mode')==='demo'
    const day=searchParams.get('date')||today()
    if (!validDay(day)||day>today()) return fail('请选择有效日期')
    if (request.method==='GET') {
      if (pathname==='/api/state') {
        const reports=readdirSync(join(dir,'reports')).filter(name=>reportPattern.test(name)&&name.startsWith('demo-')===sample)
          .sort((left,right)=>right.slice(-13).localeCompare(left.slice(-13)))
        return send({cfg,services,status,busy,reports,today:today()})
      }
      if (pathname==='/api/overview') {
        try {return send(await overview(day,sample))}
        catch {return fail('无法读取 ActivityWatch，请确认已在本机启动采集端。',503)}
      }
      if (pathname==='/api/read') {
        const name=searchParams.get('name')||''
        if (!reportPattern.test(name)||name.startsWith('demo-')!==sample||!existsSync(join(dir,'reports',name))) return fail('报告不存在',404)
        return send({name,body:readFileSync(join(dir,'reports',name),'utf8')})
      }
    }
    if (request.method==='POST') {
      if (busy) return fail('正在生成报告，请稍后再试',409)
      const input=await payload(request)
      if (pathname==='/api/settings') {
        let next
        try {next=settings(input)} catch(error){return fail(error.message)}
        if (next.ai&&!services.ai || next.push&&!(services.webhook||services.notion)) return fail('请先配置对应服务并重启')
        if (sample&&(next.auto!==cfg.auto||next.push!==cfg.push||next.ai!==cfg.ai)) return fail('请先切换到本机模式')
        if (next.auto&&!cfg.auto) {
          status={last:shift(today(),-1),note:'已开启，等待下一次复盘'}
          write('status.json',status)
        }
        write('settings.json',next)
        cfg=next
        return send({cfg})
      }
      if (pathname==='/api/generate' && Object.hasOwn(kinds,input.kind)) {
        busy=true
        try {
          const result=await generate(await connect(sample),day,input.kind,sample)
          return result.empty?fail('所选期间没有活动记录'):send(result)
        } catch {return fail('报告生成失败，请检查采集端和数据目录',503)}
        finally {busy=false}
      }
    }
    fail('没有此资源',404)
  } catch {fail('无法完成请求')}
})
// The app holds the write end of this pipe until it exits, even on a force quit.
if (process.env.RE_VIEW_APP==='1') {
  process.stdin.once('end',()=>process.exit(0))
  process.stdin.resume()
}
server.listen(port,'127.0.0.1',()=>{
  console.log('RE:VIEW '+base)
  if (process.env.DAYSCOPE_TEST!=='1') watchPresence(awPort)
  tick()
  setInterval(tick,60000).unref()
})
