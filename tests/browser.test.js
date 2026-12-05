import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import { chromium } from 'playwright-core';

test('shortlist, move, edit, capture, refresh and filter in a browser', {timeout:120000}, async () => {
  const directory = await mkdtemp(join(tmpdir(),'proofr-e2e-'));
  const probe = createServer();
  probe.listen(0,'127.0.0.1');
  await once(probe,'listening');
  const port = probe.address().port;
  await new Promise(resolve=>probe.close(resolve));
  const url = 'http://127.0.0.1:'+port;
  const server = spawn(process.execPath,[resolve('node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port',String(port)],{
    windowsHide:true,stdio:'ignore',env:{...process.env,PROOFR_RUNTIME_DIR:directory,PROOFR_MAIL_MODE:'capture'}
  });
  const ended = once(server,'exit');
  let browser;
  try {
    let ready = false;
    for (let i=0;i<80;i++) {
      if(server.exitCode!==null) break;
      try {ready=(await fetch(url+'/api/board')).ok;} catch {}
      if(ready) break;
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    assert.ok(ready,'Build the app with npm run build before the browser test.');
    const installed = [process.env.PROOFR_BROWSER_PATH,
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p && existsSync(p));
    browser = await chromium.launch({executablePath:installed});
    const page = await browser.newPage({viewport:{width:1360,height:880}});
    await page.goto(url);
    await page.getByRole('button',{name:'Add opportunity'}).first().click();
    await page.locator('.pick').filter({hasText:'Coulomb AI'}).getByRole('button',{name:'Add to shortlist'}).click();
    await page.getByLabel('Application stage').selectOption('preparing');
    await page.getByRole('button',{name:'Create draft'}).click();
    await page.getByLabel('Subject',{exact:true}).fill('Battery dashboard walkthrough');
    await page.getByRole('button',{name:'Save edits'}).click();
    await page.getByRole('button',{name:'Review complete · capture test'}).click();
    await page.getByText(/Captured locally ·/).waitFor();
    await page.reload();
    const card = page.getByRole('region',{name:'Preparing',exact:true}).getByRole('button',{name:/Coulomb AI/});
    await card.click();
    assert.equal(await page.getByLabel('Subject',{exact:true}).inputValue(),'Battery dashboard walkthrough');
    await page.getByText(/Captured locally ·/).waitFor();
    await page.getByRole('button',{name:'Close panel'}).click();
    await card.dragTo(page.getByRole('region',{name:'In conversation',exact:true}));
    await page.getByRole('region',{name:'In conversation',exact:true}).getByRole('button',{name:/Coulomb AI/}).waitFor();
    await page.setViewportSize({width:390,height:844});
    await page.getByRole('button',{name:'Listed internship',exact:true}).click();
    assert.equal(await page.locator('.card').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'No page-level horizontal overflow');
    assert.equal((await readdir(join(directory,'mail'))).length,1);
  } finally {
    await browser?.close();
    if (server.exitCode===null) server.kill();
    await ended;
    await rm(directory,{recursive:true,force:true,maxRetries:3,retryDelay:200});
  }
});
