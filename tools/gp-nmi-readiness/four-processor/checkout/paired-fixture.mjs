// Shared disposable fixture only. Never accepts a remote socket.
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

async function waitForStatus(db,xid,expected){
  const start=Date.now();
  for(;;){
    const {rows:[{status}]}=await db.query('select pg_xact_status($1::xid8) as status',[xid]);
    if(status===expected)return;
    assert.equal(status,'in progress');
    assert(Date.now()-start<5000,'unresolved transaction');
    await delay(2);
  }
}

// Pause reads on the disposable writer socket before sending COMMIT. A
// different connection must see the committed xid while the original client
// still has an unresolved query. Destroy the socket without resuming reads.
export async function interrupt(writer,observer,xid,afterCommit){
  assert.match(writer.host,/^\/tmp\/gp-recur-[a-zA-Z0-9]+\/socket$/);
  assert.equal(observer.host,writer.host);
  const socket=writer.connection.stream;
  let replies=0,delivered=false,error;
  const ended=new Promise(resolve=>writer.once('end',resolve));
  writer.on('error',err=>{error=err});
  writer.connection.on('commandComplete',()=>{replies++});
  const sent=socket.bytesWritten;
  socket.pause();
  let response;
  if(afterCommit){
    response=writer.query('commit').then(()=>{delivered=true},err=>err);
    await waitForStatus(observer,xid,'committed');
    assert(socket.bytesWritten>sent);
  }else assert.equal(socket.bytesWritten,sent);
  assert(socket.isPaused());
  assert.equal(replies,0);
  assert.equal(delivered,false);
  socket.destroy();
  await ended;
  if(afterCommit){
    const failure=await response;
    assert.match(failure?.message??'',/connection terminated/i);
    assert.equal(delivered,false);
  }else await waitForStatus(observer,xid,'aborted');
  assert.match(error?.message??'',/connection terminated/i);
  assert.equal(replies,0);
  return replies;
}
