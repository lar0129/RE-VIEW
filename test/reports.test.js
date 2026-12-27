import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {intervals,summarize,defaults,dayKey} from '../lib/activity.js'
import {demo} from '../lib/demo.js'
import {aggregate,markdown,analyze,classify,pushReport,due} from '../lib/reports.js'
const day=dayKey()
const {rows,...quality}=intervals(demo(day),day,defaults)
const stats=aggregate([{...summarize(rows,defaults),...quality}])
test('22:30 之前不重复，跨周、月、年和休眠补跑',()=>{
  assert.deepEqual(due(new Date('2026-12-27T22:29:59'),'22:30','2026-12-26'),[])
  assert.deepEqual(due(new Date('2026-12-27T22:30:00'),'22:30','2026-12-26')[0].list,['day','week'])
  const missed=due(new Date('2027-01-01T07:10:00'),'22:30','2026-12-29')
  assert.equal(missed.length,2)
  assert.deepEqual(missed[1].list,['day','month','year'])
})
test('模型只接收应用名或汇总，模型和 Webhook 用本机回环验证',async context=>{
  const requests=[]
  const server=http.createServer(async(request,response)=>{
    let body=''
    for await (const data of request) body+=data
    requests.push(body)
    response.end(JSON.stringify({choices:[{message:{content:requests.length===1?'["学习"]':'测试建议'}}]}))
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  context.after(()=>server.close())
  const address='http://127.0.0.1:'+server.address().port
  const env={AI_URL:address,AI_MODEL:'test',WEBHOOK_URL:address}
  assert.deepEqual(await classify(env,['Reader']),{Reader:'学习'})
  const aiText=await analyze(env,stats,[])
  assert.equal(aiText,'测试建议')
  assert.doesNotMatch(requests[1],/Chrome|DayScope|github|ActivityWatch|时间轴组件|个人知识库/)
  const body=markdown({kind:'day',start:day,end:day,stats,cfg:defaults,history:[],aiText})
  assert.match(body,/测试建议/)
  assert.doesNotMatch(body,/github|ActivityWatch API|时间轴组件/)
  assert.deepEqual(await pushReport(env,'test',body),{webhook:'已提交'})
  assert.equal(JSON.parse(requests[2]).text,body)
})
