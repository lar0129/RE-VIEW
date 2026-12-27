import test from 'node:test'
import assert from 'node:assert/strict'
import {range,shift,intervals,settings,summarize,defaults,validDay} from '../lib/activity.js'
const day='2026-01-01'
const start=+new Date(day+'T00:00:00')
function event(offset,duration,data) {
  return {timestamp:new Date(start+1000*offset).toISOString(),duration,data}
}
function bucket(type,events,hostname='pc') {
  return {id:type+'_'+hostname,hostname,type,events}
}
const active=(offset,duration,app='Code.exe',title='编辑')=>event(offset,duration,{app,title})
const windowBucket=(...events)=>bucket('currentwindow',events)
const web=(offset,duration,url)=>event(offset,duration,{url,title:'搜索'})
test('自然周、月、年按本地日历，跨闰年和年界',()=>{
  assert.deepEqual(range(day,'week'),{start:'2025-12-29',end:'2026-01-04'})
  assert.equal(range('2024-02-03','month').end,'2024-02-29')
  assert.equal(range(day,'year').end,'2026-12-31')
  assert.equal(shift(day,-1),'2025-12-31')
  assert.equal(validDay('2026-02-29'),false)
})
test('裁剪午夜和离开时间，空白离开记录不计入',()=>{
  const windows=windowBucket(active(-40,100),active(86395,600))
  const afk=bucket('afkstatus',[event(-10,40,{status:'not-afk'}),event(30,30,{status:'afk'}),event(86390,60,{status:'not-afk'})])
  const {rows}=intervals([windows,afk],day,defaults)
  assert.equal(summarize(rows,defaults).total,35)
  assert.equal(intervals([windows,bucket('afkstatus',[])],day,defaults).rows.length,0)
})
test('跨设备重叠只计一次，较晚激活者优先',()=>{
  const {rows,overlap}=intervals([windowBucket(active(0,3600)),bucket('currentwindow',[active(600,900,'Figma')],'mac')],day,defaults)
  assert.equal(overlap,900)
  assert.deepEqual(rows.map(row=>row.device),['pc','mac','pc'])
  assert.equal(summarize(rows,defaults).total,3600)
})
test('网页只覆盖前台浏览器，过滤查询串和片段，保留白名单搜索词',()=>{
  const {rows}=intervals([windowBucket(active(0,30,'Chrome'),active(30,90)),bucket('web.tab.current',[
    web(0,15,'https://www.bing.com/search?q=hello+world&other=private#abc'),web(15,100,'https://example.org/a?key=a')
  ])],day,defaults)
  assert.equal(rows[0].search,'hello world')
  assert.equal(rows[0].url,'https://www.bing.com/search')
  assert.equal(rows[1].url,'https://example.org/a')
  assert.equal(rows[2].url,undefined)
  assert.equal(summarize(rows,defaults).switches,2)
  assert.equal(summarize(rows,defaults).appSwitches,1)
})
test('同项目换工具保持连续，社交打断，休息不算分心',()=>{
  const {rows}=intervals([windowBucket(active(0,720,'Figma','DayScope'),active(720,900,'Code.exe','dayscope'),active(1620,80,'WeChat'),active(3000,300),active(4000,30,'Slack'))],day,defaults)
  const stats=summarize(rows,defaults)
  assert.equal(stats.focus,1620)
  assert.equal(stats.interruptions,1)
  assert.equal(stats.switches,2)
  assert.equal(stats.longest,1620)
  assert.equal(stats.hourly.flat().reduce((sum,value)=>sum+value,0),stats.total)
})
test('排除优先于自定义规则，自定义规则优先于模型',()=>{
  const {rows}=intervals([windowBucket(active(0,100,'Code.exe','1Password'),active(100,30,'Figma'),active(130,30,'Editor'))],day,defaults,{Figma:'娱乐',Editor:'学习'})
  assert.deepEqual(rows.map(row=>row.category),['工作','学习'])
  assert.throws(()=>settings({goal:-1}))
  assert.throws(()=>settings({rules:'unknown = Site'}))
})
