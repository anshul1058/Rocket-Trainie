const {chromium} = require('playwright-core');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const [port, ffmpeg, input, output] = process.argv.slice(2);
async function render() {
    const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
    try {
        const page = await browser.newPage({viewport:{width:1280,height:720}});
        await page.goto('http://127.0.0.1:'+port+'/?capture=1');
        await page.evaluate(async()=>{window.recorder = await import('/js/main.js');});
        for (const file of fs.readdirSync(input).filter(f=>f.endsWith('.mp4.json'))) {
            const flight = JSON.parse(fs.readFileSync(path.join(input,file),'utf8'));
            await page.evaluate(data=>window.recorder.setRecording(data),flight);
            const fps = 25;
            const filename = path.join(output,file.slice(0,-5));
            const encoder = spawn(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
                '-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-crf','18','-preset','veryfast',
                '-pix_fmt','yuv420p','-movflags','+faststart',filename],{stdio:['pipe','ignore','inherit']});
            const finished = once(encoder,'close');
            try {
                for (let i=0;i<Math.ceil((flight.duration+1.2)*fps);i++) {
                    const jpeg = await page.evaluate(t=>window.recorder.recordingFrame(t),i/fps);
                    if (!encoder.stdin.write(Buffer.from(jpeg.split(',')[1],'base64'))) await once(encoder.stdin,'drain');
                }
            } finally {encoder.stdin.end();}
            if ((await finished)[0]!==0) throw new Error('Encoding failed: '+filename);
            console.log('Rendered',filename);
        }
    } finally {await browser.close();}
}
render().catch(e=>{console.error(e);process.exitCode=1;});
