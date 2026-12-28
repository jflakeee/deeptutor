// Render the same browser lesson without a browser. Pipe RGB frames to FFmpeg.
const { createCanvas }=require('@napi-rs/canvas')
const { spawn }=require('node:child_process')
const { once }=require('node:events')
const fs=require('node:fs'),vm=require('node:vm')
const ctx=vm.createContext({})
for(const file of ['visualization/frame.js','video/lesson.js'])
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx)
const canvas=createCanvas(960,540), g=canvas.getContext('2d')
const duration=vm.runInContext('duration',ctx),fps=24
async function run(){
 const child=spawn('ffmpeg',['-nostdin','-loglevel','error','-n','-f','rawvideo','-pixel_format','rgba','-video_size','960x540','-framerate',String(fps),'-i','-','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart','lesson.mp4'],{stdio:['pipe','inherit','inherit']})
 const completion=once(child,'close')
 for(let i=0;i<duration*fps;i++){
   ctx.lessonFrame(canvas,i/fps)
   if(!child.stdin.write(Buffer.from(g.getImageData(0,0,960,540).data)))await once(child.stdin,'drain')
 }
 child.stdin.end()
 if((await completion)[0])process.exitCode=1
}
run().catch(e=>{console.error(e);process.exitCode=1})
