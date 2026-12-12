"""Sample a private test subprocess tree. System GPU usage includes the desktop."""
import ctypes as c
import json, os, sys, time, subprocess
from pathlib import Path
import psutil
root=Path(__file__).resolve().parents[1]
out=root/'evidence'/'bench'
out.mkdir(exist_ok=True)
class Memory(c.Structure):
    _fields_=[('total',c.c_ulonglong),('free',c.c_ulonglong),('used',c.c_ulonglong)]
lib=c.WinDLL('nvml.dll')
assert lib.nvmlInit_v2()==0
gpu=c.c_void_p()
assert lib.nvmlDeviceGetHandleByIndex_v2(0,c.byref(gpu))==0
def used():
    m=Memory()
    return round(m.used/1048576,1) if lib.nvmlDeviceGetMemoryInfo(gpu,c.byref(m))==0 else None
def main(actions):
    exe=Path.home()/'.codex/tooling/design-studio/node-v26.11.1-win-x64/node.exe'
    data={}
    for action in actions:
        baseline=used();peak_gpu=baseline;peak_tree=0;peaks={};start=time.monotonic()
        with subprocess.Popen([str(exe),'tests/ai-journey.cjs',action],cwd=root,env={**os.environ,'LS_AI_BENCH':'1'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT) as child:
            parent=psutil.Process(child.pid)
            while child.poll() is None:
                try:nodes=[parent,*parent.children(recursive=True)]
                except psutil.NoSuchProcess:nodes=[]
                mem=0
                for n in nodes:
                    try:
                        info=n.memory_info();mem+=info.rss
                        peaks[n.pid]=max(peaks.get(n.pid,0),getattr(info,'peak_wset',info.rss))
                    except (psutil.NoSuchProcess,psutil.AccessDenied):pass
                peak_tree=max(peak_tree,mem);peak_gpu=max(peak_gpu,used());time.sleep(.25)
            msg=child.stdout.read().decode('utf-8','replace').strip()
        data[action]=dict(success=child.returncode==0,seconds=round(time.monotonic()-start,1),treeRssPeakMiB=round(peak_tree/1048576,1),largestProcessPeakWorkingSetMiB=round(max(peaks.values(),default=0)/1048576,1),wholeGpuStartMiB=baseline,wholeGpuPeakMiB=peak_gpu,processCount=len(peaks))
        (out/'memory.json').write_text(json.dumps(data,indent=2),encoding='utf-8')
        print(action,data[action],msg[:150],flush=True)
        if child.returncode:raise SystemExit(child.returncode)
try:main(sys.argv[1:] or ['text','story','design','vision','tts','transcribe','image','variation','music','video'])
finally:lib.nvmlShutdown()
