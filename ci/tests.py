from release import sync
import subprocess, re, json, copy
from pathlib import Path
html=Path('apps-script/Index.html').read_text()
scripts=re.findall(r'<script>(.*?)</script>',html,re.S)
assert scripts
for script in scripts: subprocess.run(['node','--check'],input=script.encode(),check=True)
def trial(case):
    cfg=dict(versionNumber=1,scriptId='s')
    opt=dict(access='ANYONE' if case=='public' else 'MYSELF',executeAs='USER_DEPLOYING')
    dep=dict(deploymentId='d',deploymentConfig=cfg,entryPoints=[dict(webApp=dict(url='url',entryPointConfig=opt))])
    files=[dict(name='appsscript',type='JSON',source=json.dumps(dict(webapp=opt))),
           dict(name='コード',type='SERVER_JS',source='BookHunter'),
           dict(name='Index',type='HTML',source='BookHunter')]
    if case=='extra':files.append(files[1])
    state={'head':files,1:copy.deepcopy(files)}
    if case=='dirty': files[-1]['source']+=' edit'
    writes=[]
    def api(path,method='GET',body=None):
        if method!='GET':writes.append(path)
        if path=='/deployments/d':
            if body:dep['deploymentConfig']=body['deploymentConfig']
            return dep
        if path=='/versions':
            state[2]=copy.deepcopy(state['head'])
            return dict(versionNumber=2)
        if body:state['head']=body['files']
        return dict(files=state[int(path.split('=')[1]) if '=' in path else 'head'])
    try: sync(api,'s','d',case!='check')
    except ValueError:
        assert case in ('public','extra','dirty') and not writes
        return
    assert case in ('check','deploy')
    if case=='deploy':
        sync(api,'s','d',True)
        assert writes==['/content','/versions','/deployments/d']
    else: assert not writes
for case in ('public','extra','dirty','check','deploy'):trial(case)
