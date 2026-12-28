import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'

export function presenceClock() {
  let previous=0, lastMotion=-Infinity, lastInput=-Infinity, wasBlocked=false
  return function sample(now,idle,blocked,motion) {
    const start=previous
    previous=now
    if (blocked || now-start>10000) lastMotion=-Infinity
    const input=now-idle
    const cutoff=Math.max(lastMotion,lastInput)+60000
    lastInput=input
    const pieces=[]
    function add(from,to,active) {
      if (to>from) pieces.push({timestamp:new Date(from).toISOString(),duration:(to-from)/1000,data:{active}})
    }
    if (start && now-start<=10000 && now>start) {
      if (blocked || wasBlocked) add(start,now,false)
      else {
        const end=Math.max(start,Math.min(cutoff,now))
        add(start,end,true)
        const resumed=input>start?Math.max(end,input):now
        add(end,resumed,false)
        add(resumed,now,true)
      }
    }
    if (!blocked && (motion || wasBlocked)) lastMotion=now
    wasBlocked=blocked
    return pieces
  }
}

export function watchPresence(port) {
  if (!['win32','darwin'].includes(process.platform)) return
  const windows=process.platform==='win32'
  const script=fileURLToPath(new URL(windows?'idle-windows.ps1':'idle-macos.swift',import.meta.url))
  const helperPath=fileURLToPath(new URL('../../MacOS/idle-macos',import.meta.url))
  const bundled=!windows && !existsSync(script) && existsSync(helperPath)
  const command=windows?'powershell.exe':bundled?helperPath:'/usr/bin/xcrun'
  const args=windows?['-NoProfile','-NonInteractive','-File',script]:bundled?[]:['swift',script]
  const base='http://127.0.0.1:'+port+'/api/0/'
  let stopped=false,child,retry
  async function request(path,body) {
    const response=await fetch(base+path,{method:body?'POST':'GET',redirect:'error',
      signal:AbortSignal.timeout(4500),headers:{'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined})
    if (!response.ok) throw Error('ActivityWatch HTTP '+response.status)
    if (body) {await response.text();return}
    return response.json()
  }
  function reconnect() {
    if (!stopped) retry=setTimeout(start,15000)
  }
  async function start() {
    try {
      const buckets=await request('buckets/')
      const local=Object.entries(buckets).find(([id,bucket])=>bucket.type==='currentwindow'&&!id.includes('-synced-from-'))
      if (!local?.[1].hostname) return reconnect()
      const hostname=local[1].hostname
      const id='aw-watcher-re-view_'+hostname
      const path='buckets/'+encodeURIComponent(id)
      if (!buckets[id]) await request(path,{hostname,type:'re.view.presence',client:'aw-watcher-re-view'})
      if (stopped) return
      child=spawn(command,args,{windowsHide:true,stdio:['pipe','pipe','ignore']})
      child.once('error',()=>console.error('RE:VIEW presence helper unavailable'))
      child.once('close',reconnect)
      const sample=presenceClock()
      const helper=child
      const source=createInterface({input:helper.stdout})
      try {
        for await (const line of source) {
          if (!/^\d+,[01],[01]$/.test(line)) continue
          const [idle,blocked,motion]=line.split(',').map(Number)
          for (const event of sample(Date.now(),idle,blocked,motion)) {
            await request(path+'/heartbeat?pulsetime=3',event)
          }
        }
      } catch {helper.kill()}
    } catch {reconnect()}
  }
  process.once('exit',()=>{stopped=true;clearTimeout(retry);child?.kill()})
  start()
}
