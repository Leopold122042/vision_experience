'use strict';
// Read-only location of the user's preset inputs. No run directory is created here.
const path=require('node:path');
const root=path.resolve(process.env.VT_PRIVATE_DIR||path.join(require('node:os').homedir(),
  'Documents','Vision_hub','work','visiontree-p2-phase1','private'));
const relative=path.relative(path.resolve(__dirname,'../..'),root);
if(!relative||(!path.isAbsolute(relative)&&!relative.startsWith('..'+path.sep)))
  throw Error('VT_PRIVATE_DIR 必须位于当前代码库之外。');
module.exports=root;
