// Record the full Mission Control interface, including telemetry, at a fixed rate.
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const root = path.join(__dirname, '..');
const data = require('../simulator/data/optimized/flight_1.json');

async function capture() {
    const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
    try {
        const page = await browser.newPage({viewport:{width:1280,height:800}});
        await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
        await page.goto('http://127.0.0.1:8000/');
        await page.getByText('PREVIEW',{exact:true}).waitFor({timeout:10000});
        await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
        await page.mouse.move(1,1);
        await page.keyboard.press('Space');
        const output = path.join(root,'docs/replays/mission-control.mp4');
        const ffmpeg = spawn(process.argv[2], ['-loglevel','error','-y','-f','image2pipe','-framerate','20',
            '-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-pix_fmt','yuv420p','-crf','26',
            '-movflags','+faststart',output],{stdio:['pipe','ignore','inherit']});
        const done = once(ffmpeg,'close');
        try {
            for (let i=0; i<Math.ceil((data.duration+1)*20); i++) {
                await page.clock.fastForward(50);
                if (i===53) await page.screenshot({path:path.join(root,'docs/simulator.jpg'),quality:76});
                const bytes = await page.screenshot({type:'jpeg',quality:90});
                if (!ffmpeg.stdin.write(bytes)) await once(ffmpeg.stdin,'drain');
            }
        } finally { ffmpeg.stdin.end(); }
        if ((await done)[0]!==0 || (await page.locator('#status').innerText())!=='SUCCESS') {
            throw new Error('Flight recording did not complete');
        }
    } finally { await browser.close(); }
}
capture().catch(error=>{console.error(error);process.exitCode=1;});
