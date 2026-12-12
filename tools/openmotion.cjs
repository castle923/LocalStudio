'use strict'
const {studio,dep,path,root,fs}=require('../core/paths.cjs')
const source=path.join(studio,'openmotion','studio','src').replaceAll('\\','/'),build=dep('esbuild')
async function main(){
 const license='/*! OpenMotion local 31e50fbf · Apache-2.0 · see licenses/openmotion.txt. LocalStudio adapter. */'
 await build.build({stdin:{resolveDir:source,contents:'export * from '+JSON.stringify(source+'/player/lib/time.ts')+';export {generateTicks} from '+JSON.stringify(source+'/player/components/timelineRulerGeometry.ts'),loader:'ts'},bundle:true,format:'iife',globalName:'MotionTime',outfile:path.join(root,'ui','openmotion-time.js'),banner:{js:license},minify:true})
 await build.build({stdin:{resolveDir:source,contents:'export {buildCaptionModel,extractTranscript} from '+JSON.stringify(source+'/captions/parser.ts')+';export {generateCaptionHtml} from '+JSON.stringify(source+'/captions/generator.ts'),loader:'ts'},bundle:true,platform:'node',format:'cjs',outfile:path.join(root,'core','openmotion-caption.cjs'),banner:{js:license},minify:true})
}main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>build.stop())
