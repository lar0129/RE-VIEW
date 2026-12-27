import {shift,dayKey} from './activity.js'

const patterns=[
  ['Code.exe','DayScope · 时间轴组件',''],
  ['Chrome','DayScope · 活动数据模型','https://github.com/demo/dayscope'],
  ['Figma','DayScope · 仪表盘设计',''],
  ['WeChat','微信 · 讨论组',''],
  ['Obsidian','个人知识库 · 学习笔记 · 教程',''],
  ['Chrome','论文 · 工作中的注意力迁移','https://arxiv.org/abs/1234'],
  ['Chrome','Bilibili · 旅行日记','https://www.bilibili.com/video/sample'],
  ['Chrome','DayScope · 时间统计方法','https://www.google.com/search?q=ActivityWatch+API'],
  ['Notion','读书清单',''],
  ['Slack','团队沟通','']
]
export function demo(day) {
  if (day>dayKey() || day<shift(dayKey(),-380)) return []
  const seed=Number(day.replaceAll('-',''))
  const desktop='Studio · Windows',laptop='Air · macOS'
  const windows=[],mac=[],web=[],macWeb=[]
  function session(hour,parts,portable=false) {
    let cursor=+new Date(day+'T00:00:00')+hour*60000
    for (const [index,minutes] of parts) {
      const [app,title,url]=patterns[index]
      const duration=Math.max(1,minutes+((seed+index+minutes)%5)-2)*60
      const timestamp=new Date(cursor).toISOString()
      ;(portable?mac:windows).push({timestamp,duration,data:{app:portable&&app==='Code.exe'?'Visual Studio Code':app,title}})
      if (url) (portable?macWeb:web).push({timestamp,duration,data:{url,title}})
      cursor+=duration*1000
    }
  }
  session(508,[[3,6],[8,9],[0,22],[1,6],[0,29],[2,18],[3,5],[9,6],[2,16],[1,5],[0,22]])
  session(692,[[5,21],[4,18],[6,10]],true)
  session(795,[[3,7],[2,24],[0,15],[7,6],[1,10],[0,12],[9,9],[3,3],[8,10],[6,10]])
  session(930,[[5,12],[5,10],[4,27],[3,10],[9,5],[2,14],[1,5],[0,9]],true)
  session(1120,[[6,16],[3,5],[4,20],[5,8],[6,9]],true)
  if (seed%3) session(1235,[[0,22],[1,9],[2,8],[9,4]],true)
  return [[desktop,'currentwindow',windows],[laptop,'currentwindow',mac],[desktop,'web.tab.current',web],[laptop,'web.tab.current',macWeb],
    ...[desktop,laptop].map(device=>[device,'afkstatus',[{timestamp:new Date(day+'T00:00:00').toISOString(),duration:90000,data:{status:'not-afk'}}]])]
    .map(([hostname,type,events])=>({hostname,type,events,id:type+'_'+hostname}))
}
