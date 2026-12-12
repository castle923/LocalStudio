'use strict'
// Applied only to the bundled HyperFrames child. Local assets and ephemeral loopback listeners are supported.
const net=require('node:net')
const local=h=>!h||/^(localhost|127(?:\.\d+){3}|::1|\[::1\])$/i.test(String(h))
const connect=net.Socket.prototype.connect
net.Socket.prototype.connect=function(...args){
 const a=Array.isArray(args[0])?args[0]:args,opt=a[0],host=typeof opt==='object'?opt?.host:typeof a[1]==='string'?a[1]:null
 if(!local(host))throw Error('LocalStudio blocked an external render request')
 return connect.apply(this,args)
}
const listen=net.Server.prototype.listen
net.Server.prototype.listen=function(...args){
 if(typeof args[0]==='object'&&args[0]&&'port' in args[0])args[0]={...args[0],host:'127.0.0.1'}
 else if(typeof args[0]==='number'||typeof args[0]==='string'&&/^\d+$/.test(args[0])){if(typeof args[1]==='string')args[1]='127.0.0.1';else args.splice(1,0,'127.0.0.1')}
 return listen.apply(this,args)
}
