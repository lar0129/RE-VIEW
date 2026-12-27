const panel=document.querySelector('#snapshots')
const startButton=panel.querySelector('#capture')
const stopButton=panel.querySelector('#stop')
const choose=panel.querySelector('#folder')
const notice=panel.querySelector('p')
const interval=panel.querySelector('select')
const badge=document.querySelector('#captureNotice')
let stream,video,folder,timeout,expires,count,session=0,deadline
function stop() {
  session++
  clearTimeout(timeout)
  clearTimeout(deadline)
  stream?.getTracks().forEach(track=>track.stop())
  if (video) video.srcObject=null
  folder=video=stream=null
  badge.hidden=stopButton.hidden=choose.hidden=true
  startButton.disabled=interval.disabled=false
  notice.textContent='截图已停止。本次保存 '+(count||0)+' 张。'
}
stopButton.onclick=stop
badge.onclick=stop
window.addEventListener('pagehide',stop)
const source=document.querySelector('#mode')
function updatePanel() {
  panel.hidden=location.hash!=='#settings'||source.value!=='live'
}
source.addEventListener('change',()=>{if(stream||startButton.disabled) stop();updatePanel()})
window.addEventListener('hashchange',updatePanel)
updatePanel()
async function capture(id) {
  if (id!==session) return
  if (Date.now()>=expires||stream?.getVideoTracks()[0]?.readyState!=='live') return stop()
  try {
    if (!video.videoWidth || !video.videoHeight) throw Error()
    const canvas=document.createElement('canvas')
    canvas.width=video.videoWidth
    canvas.height=video.videoHeight
    canvas.getContext('2d').drawImage(video,0,0)
    const data=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84))
    if (!data || id!==session) return
    const name='DayScope-'+new Date().toISOString().replaceAll(':','-')+'.jpg'
    const file=await folder.getFileHandle(name,{create:true})
    const handle=await file.createWritable()
    if (id!==session) return handle.abort()
    await handle.write(data)
    await handle.close()
    if (id!==session) return
    count++
    notice.textContent='截图中，已保存 '+count+' 张。下次约在 '+interval.value+' 分钟后。'
    timeout=setTimeout(()=>capture(id),Number(interval.value)*60000)
  } catch {
    if (id!==session) return
    stop()
    notice.textContent='无法保存截图，已停止。请检查所选目录的写入权限。'
  }
}
startButton.onclick=async()=>{
  if (!navigator.mediaDevices?.getDisplayMedia||!window.showDirectoryPicker) {
    notice.textContent='需要桌面版 Chrome 或 Edge 的屏幕共享和文件夹写入功能。'
    return
  }
  const id=++session
  startButton.disabled=interval.disabled=true
  count=0
  try {
    const selected=await navigator.mediaDevices.getDisplayMedia({audio:false,video:true})
    if (session!==id) {selected.getTracks().forEach(track=>track.stop());return}
    stream=selected
    expires=Date.now()+2*3600000
    deadline=setTimeout(stop,2*3600000)
    const track=stream.getVideoTracks()[0]
    track.onended=()=>{if (session===id) stop()}
    video=document.createElement('video')
    video.muted=true
    video.srcObject=stream
    await video.play()
    if (id!==session) return
    badge.hidden=stopButton.hidden=false
    notice.textContent='正在共享，尚未保存。点击「选择文件夹并开始」后立即保存第一张。'
    choose.hidden=false
    choose.onclick=async()=>{
      choose.hidden=true
      try {
        const picked=await window.showDirectoryPicker({mode:'readwrite'})
        if (session!==id) return
        folder=picked
        capture(id)
      } catch {if (session===id) stop()}
    }
  } catch {if (session===id) stop()}
}
