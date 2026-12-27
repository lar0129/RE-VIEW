import test from 'node:test'
import assert from 'node:assert/strict'
import {presenceClock} from '../lib/presence.js'
import {intervals,defaults,summarize} from '../lib/activity.js'

const day='2026-12-27'
const base=Date.parse(day+'T10:00:00')
function series(points) {
  const sample=presenceClock()
  return points.flatMap(([second,idle,blocked=false,moved=false])=>sample(base+second*1000,idle*1000,blocked,moved))
}
function results(events,app='Code.exe') {
  const buckets=['currentwindow','afkstatus','re.view.presence'].map(type=>({
    id:type,hostname:'laptop',type,events:type==='re.view.presence'?events:[
      {timestamp:new Date(base).toISOString(),duration:120,data:type==='currentwindow'?{app}:{status:'not-afk'}}
    ]
  }))
  return summarize(intervals(buckets,day,defaults).rows,defaults)
}
test('静止满一分钟停计，保留阈值前时长，恢复输入后再计',()=>{
  const points=Array.from({length:36},(_,index)=>[index*2,index*2])
  const events=series([...points,[72,0],[74,2]])
  assert.equal(results(events).total,108)
  assert.equal(events.filter(event=>!event.data.active).reduce((sum,event)=>sum+event.duration,0),12)
})
test('屏幕变化重置一分钟，屏保和锁屏优先',()=>{
  const sample=presenceClock()
  sample(base,59000,false,true)
  assert.equal(sample(base+3000,62000,false,false)[0].data.active,true)
  assert.equal(sample(base+5000,64000,true,true)[0].data.active,false)
  assert.equal(sample(base+7000,0,true,true)[0].data.active,false)
  assert.equal(sample(base+9000,0,false,false)[0].data.active,false)
  assert.equal(sample(base+11000,2000,false,false)[0].data.active,true)
  assert.equal(results([],'Mystify.scr').total,0)
})
test('跨设备仅暂停静止设备，旧记录沿用离开状态',()=>{
  const events=series([[0,59],[2,61],[4,63]])
  assert.equal(results(events).total,117)
  assert.equal(results([]).total,120)
  const raw=(id,hostname,type,data)=>({id,hostname,type,events:[{timestamp:new Date(base).toISOString(),duration:4,data}]})
  const {rows}=intervals([raw('a','pc','currentwindow',{app:'Figma'}),raw('b','pc','re.view.presence',{active:false}),
    raw('c','mac','currentwindow',{app:'Chrome'})],day,defaults)
  assert.deepEqual(rows.map(row=>row.device),['mac'])
})
test('休眠后不补算未观察的时间，过阈值区间按毫秒裁剪',()=>{
  const events=series([[0,57.5],[4,61.5],[80,0]])
  assert.deepEqual(events.map(event=>event.duration),[2.5,1.5])
})
test('无键鼠输入时持续变化的画面优先于 ActivityWatch 离开状态',()=>{
  const events=series(Array.from({length:61},(_,index)=>[index*2,200+index*2,false,true]))
  const bucket=(type,data)=>({id:type,hostname:'desktop',type,events:[
    {timestamp:new Date(base).toISOString(),duration:120,data}
  ]})
  const {rows}=intervals([bucket('currentwindow',{app:'Video'}),bucket('afkstatus',{status:'afk'}),
    {id:'local',hostname:'desktop',type:'re.view.presence',events}],day,defaults)
  assert.equal(summarize(rows,defaults).total,120)
})
