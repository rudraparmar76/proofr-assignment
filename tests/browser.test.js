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
import { resumePdf } from './resume-fixture.js';

test('shortlist, move, edit, capture, refresh and filter in a browser', {timeout:120000}, async () => {
  const directory = await mkdtemp(join(tmpdir(),'proofr-e2e-'));
  const probe = createServer();
  probe.listen(0,'127.0.0.1');
  await once(probe,'listening');
  const port = probe.address().port;
  await new Promise(resolve=>probe.close(resolve));
  const url = 'http://127.0.0.1:'+port;
  const server = spawn(process.execPath,[resolve('node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port',String(port)],{
    windowsHide:true,stdio:'ignore',env:{...process.env,GEMINI_API_KEY:'',PROOFR_RUNTIME_DIR:directory,PROOFR_MAIL_MODE:'capture'}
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
    const page = await browser.newPage({viewport:{width:1360,height:880},hasTouch:true});
    await page.goto(url);
    const find=page.getByRole('button',{name:'Find opportunities',exact:true});
    await find.first().click();
    await page.getByRole('dialog',{name:'Find opportunities'}).getByRole('button',{name:'Close panel'}).click();
    await page.getByRole('region',{name:'Shortlisted',exact:true}).getByRole('button',{name:'Find opportunities'}).click();
    await page.getByRole('heading',{name:'Find opportunities',exact:true}).waitFor();
    await page.getByRole('button',{name:'View all 10 listings'}).click();
    assert.equal(await page.locator('.catalog-card').count(),10);
    await page.getByLabel('Search opportunities',{exact:true}).fill('Coulomb');
    const marketing=page.locator('.catalog-card');
    await marketing.getByRole('heading',{name:'Marketing Intern',exact:true}).waitFor();
    assert.equal(await marketing.count(),1);
    await marketing.locator('summary').click();
    await marketing.getByRole('heading',{name:'Why this project'}).waitFor();
    await page.getByLabel('Track',{exact:true}).selectOption('engineering');
    await page.getByText('No listings match this search.',{exact:false}).waitFor();
    await page.getByRole('button',{name:'Clear filters'}).click();
    await page.getByLabel('Listing status',{exact:true}).selectOption('Listing closed');
    await page.locator('.catalog-card').getByText('mytribe',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Explore founders',exact:true}).click();
    const firstPick=page.locator('.pick').filter({hasText:'Coulomb AI'});
    const xy=await page.locator('.pick').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().left));
    assert.equal(new Set(xy).size,3);
    await firstPick.getByRole('button',{name:'Skip',exact:true}).press('Enter');
    await page.getByRole('button',{name:'Undo'}).press('Enter');
    await page.setViewportSize({width:390,height:844});
    const session=await page.context().newCDPSession(page);
    async function swipe(dx){
      const heading=firstPick.getByRole('heading',{name:'Coulomb AI'});
      await heading.scrollIntoViewIfNeeded();
      const rect=await heading.boundingBox();
      const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
      for(const [type,offset] of [['touchStart',0],['touchMove',dx],['touchEnd',dx]]){
        await session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+offset,y}]});
      }
    }
    await swipe(-95);
    await page.getByText('Coulomb AI · Skipped',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Undo'}).tap();
    await firstPick.waitFor();
    await swipe(95);
    await page.getByRole('button',{name:'Undo'}).tap();
    await page.setViewportSize({width:1360,height:880});
    await firstPick.getByRole('button',{name:'Save',exact:true}).press('Enter');
    await page.getByRole('button',{name:'Open card'}).click();
    await page.getByRole('button',{name:'Draft with AI'}).click();
    await page.getByText('Confirmed contribution',{exact:true}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Confirm and compose'}).isDisabled(),true);
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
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
    await page.getByLabel('Active workspace').selectOption('create');
    const upload=page.getByLabel('Text-based PDF');
    await upload.setInputFiles({name:'fictional.pdf',mimeType:'application/pdf',buffer:resumePdf([
      'Test Candidate','Education: Example College','Projects','Battery logger','- Built a battery logger'])});
    await page.getByText('Review the extracted facts', {exact:false}).waitFor();
    assert.equal(await page.getByLabel('Project name',{exact:true}).inputValue(),'Battery logger');
    await page.getByLabel('Required location').fill('Canada');
    await upload.setInputFiles({name:'image-only.pdf',mimeType:'application/pdf',buffer:resumePdf([])});
    await page.getByText('Could not read this PDF.',{exact:false}).waitFor();
    assert.equal(await page.getByLabel('Required location').inputValue(),'Canada');
    await page.getByLabel('Paste résumé text').fill('Test Candidate\nEducation: Example College\nProjects\nBattery logger\n- Tested battery temperature alerts');
    await page.getByRole('button',{name:'Extract facts'}).click();
    await page.getByText('Review the extracted facts',{exact:false}).waitFor();
    await page.getByLabel('My personal contribution').fill('I tested battery temperature alerts.');
    await page.getByRole('button',{name:'Confirm facts and find matches'}).click();
    await page.getByRole('button',{name:'Listed internships',exact:true}).click();
    await page.getByText('No current listing matches',{exact:false}).waitFor();
    await page.getByRole('button',{name:'Explore founders'}).click();
    await page.locator('.pick').filter({hasText:'Coulomb AI'}).getByRole('button',{name:'Save',exact:true}).click();
    await page.getByRole('button',{name:'Open card'}).click();
    await page.getByRole('button',{name:'Create draft'}).click();
    const message=page.getByRole('textbox',{name:'Message',exact:true});
    assert.match(await message.inputValue(),/I tested battery temperature alerts/);
    await page.reload();
    await page.getByRole('region',{name:'Shortlisted',exact:true}).getByRole('button',{name:/Coulomb AI/}).waitFor();
    assert.equal(await page.getByLabel('Active workspace').inputValue(),'personal');
    await page.getByRole('button',{name:'Edit profile'}).click();
    await page.getByRole('button',{name:'Delete my profile'}).click();
    await page.getByRole('button',{name:'Confirm deletion'}).click();
    await page.getByRole('region',{name:'In conversation',exact:true}).getByRole('button',{name:/Coulomb AI/}).waitFor();
  } finally {
    await browser?.close();
    if (server.exitCode===null) server.kill();
    await ended;
    await rm(directory,{recursive:true,force:true,maxRetries:3,retryDelay:200});
  }
});
