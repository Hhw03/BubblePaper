// BibblePaper Win64 host. Only dropped PDFs and the embedded UI are served.
// No generic filesystem endpoint. Data never leaves the loopback interface.
typedef unsigned char byte;
typedef unsigned short W;
typedef unsigned U;
typedef unsigned long long Q;
typedef long long L;
typedef void* H;
typedef struct {int x,y;} Point;
typedef struct {int l,t,r,b;} Rect;
typedef struct {U style;L (*proc)(H,U,Q,L);int a,b;H instance,icon,cursor,brush;const W *menu,*cls;} Class;
typedef struct {U size;H hwnd;U id,flags,callback;H icon;W tip[128];U state,mask;W info[256];U timeout;W title[64];U infoflag;byte guid[16];H big;} Tray;
_Static_assert(sizeof(Class)==72&&sizeof(Tray)==976,"Win64 sizes");
// The build script derives imports only for functions used by the linker.
// DLL KERNEL32
extern void ExitProcess(U);
extern U GetModuleFileNameW(H,W*,U);
extern H CreateJobObjectW(H,const W*);
extern int SetInformationJobObject(H,int,H,U);
extern int AssignProcessToJobObject(H,H);
extern int CreateProcessW(const W*,W*,H,H,int,U,H,const W*,H,H);
extern U ResumeThread(H);
extern int TerminateProcess(H,U);
extern U WaitForSingleObject(H,U);
extern H GetModuleHandleW(const W*);
extern H CreateThread(H,Q,U (*)(H),H,U,U*);
extern H CreateFileW(const W*,U,U,H,U,U,H);
extern int ReadFile(H,void*,U,U*,H);
extern int GetFileSizeEx(H,L*);
extern int CloseHandle(H);
extern int WideCharToMultiByte(U,U,const W*,int,char*,int,H,H);
extern U GetEnvironmentVariableW(const W*,W*,U);
extern U GetFileAttributesW(const W*);
extern int lstrcmpiW(const W*,const W*);
extern int lstrlenW(const W*);
extern W* lstrcpyW(W*,const W*);
extern W* lstrcatW(W*,const W*);
extern void Sleep(U);
// DLL BCRYPT
extern int BCryptGenRandom(H,byte*,U,U);
// DLL WS2_32
extern int WSAStartup(U,void*);
extern Q socket(int,int,int);
extern int bind(Q,const void*,int);
extern int setsockopt(Q,int,int,const void*,int);
extern int listen(Q,int);
extern Q accept(Q,H,H);
extern int send(Q,const char*,int,int);
extern int recv(Q,char*,int,int);
extern int closesocket(Q);
extern int shutdown(Q,int);
// DLL USER32
extern int SetProcessDPIAware(void);
extern int MessageBoxW(H,const W*,const W*,U);
extern W RegisterClassW(Class*);
extern H CreateWindowExW(U,const W*,const W*,U,int,int,int,int,H,H,H,H);
extern L DefWindowProcW(H,U,Q,L);
extern int ShowWindow(H,int);
extern int SetWindowRgn(H,H,int);
extern int UpdateWindow(H);
extern int SetForegroundWindow(H);
extern int GetWindowTextW(H,W*,int);
extern int EnumWindows(int (*)(H,L),L);
extern int IsWindowVisible(H);
extern int IsIconic(H);
extern int GetMessageW(H,H,U,U);
extern int TranslateMessage(H);
extern L DispatchMessageW(H);
extern int PostMessageW(H,U,Q,L);
extern H FindWindowW(const W*,const W*);
extern int SystemParametersInfoW(U,U,H,U);
extern H LoadCursorW(H,const W*);
extern H CreateIconFromResourceEx(byte*,U,int,U,int,int,U);
extern H BeginPaint(H,H);
extern int DrawIconEx(H,int,int,H,int,int,U,H,U);
extern int EndPaint(H,H);
extern int GetCursorPos(Point*);
extern H CreatePopupMenu(void);
extern int AppendMenuW(H,U,Q,const W*);
extern int TrackPopupMenu(H,U,int,int,int,H,H);
extern int DestroyMenu(H);
extern int GetWindowRect(H,Rect*);
extern H SetCapture(H);
extern int ReleaseCapture(void);
extern int SetWindowPos(H,H,int,int,int,int,U);
extern int GetSystemMetrics(int);
// DLL GDI32
extern H CreateEllipticRgn(int,int,int,int);
// DLL SHELL32
extern void DragAcceptFiles(H,int);
extern U DragQueryFileW(H,U,W*,U);
extern void DragFinish(H);
extern int Shell_NotifyIconW(U,Tray*);
extern H ShellExecuteW(H,const W*,const W*,const W*,const W*,int);

extern byte htmlStart[],htmlEnd[],iconStart[],iconEnd[];
static H hwnd,ballIcon;
static Tray tray;
static Class wc;
static const W appClass[]=L"PaperDrop.Local.Tray.v1";
static Q listener;
static int sz=68;
static W paths[256][1024],url[128],arg[200],exe[1024];
static volatile U front,back,shown=1;
static char token[34],header[20000],request[8192],data[65536],fileName[4096];
static byte wsa[1024];
static const char hex[]="0123456789abcdef";
static int starts(const char*s,const char*prefix){while(*prefix)if(*s++!=*prefix++)return 0;return 1;}
static char* add(char*d,const char*s){while(*s)*d++=*s++;return d;}
static char* decimal(char*d,U n){if(n>=10)d=decimal(d,n/10);*d++='0'+n%10;return d;}
static int emit(Q sock,const char*s,int n){
 while(n>0){int m=send(sock,s,n,0);if(m<=0)return 0;n-=m;s+=m;}return 1;
}
// Optional local Xiaomi runtime. The base build never downloads model files.
// Fixed paths and flags only. A Win64 job owns the child for the host lifetime.
static char aiKey[33];
static int modelReply;
#ifndef PAPERDROP_TEST
static H aiProcess,aiJob;
static W aiRoot[1024],aiPath[1100],aiArg[1000];
static Q limits[18],startup[13];
static int filePresent(const W *part){
 lstrcpyW(aiPath,aiRoot);lstrcatW(aiPath,part);
 U attr=GetFileAttributesW(aiPath);return attr!=0xffffffffU&&!(attr&0x10);
}
static int aiPresent(void){
 U n=GetModuleFileNameW(0,aiRoot,1024);
 if(n==0||n>=1024)return 0;
 while(n&&aiRoot[n-1]!='\\')n--;
 if(!n)return 0;
 aiRoot[n]=0;
 return filePresent(L"models\\ready-v1")&&filePresent(L"models\\model.gguf")&&
        filePresent(L"models\\mmproj.gguf")&&filePresent(L"engine\\llama-server.exe");
}
static int aiRunning(void){
 if(!aiProcess)return 0;
 if(WaitForSingleObject(aiProcess,0)==258)return 1;
 CloseHandle(aiProcess);aiProcess=0;return 0;
}
static int startAI(void){
 if(aiRunning())return 1;
 if(!aiPresent())return 0;
 if(!aiJob){
  aiJob=CreateJobObjectW(0,0);if(!aiJob)return 0;
  limits[2]=0x2000; // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
  if(!SetInformationJobObject(aiJob,9,limits,sizeof(limits))){CloseHandle(aiJob);aiJob=0;return 0;}
 }
 byte key[16];if(BCryptGenRandom(0,key,16,2))return 0;
 lstrcpyW(aiArg,L"llama-server.exe -m models/model.gguf --mmproj models/mmproj.gguf "
    L"--host 127.0.0.1 --port 47862 --offline --alias PaperDrop-Xiaomi -ngl 0 -c 8192 --parallel 1 "
    L"--cors-origins http://127.0.0.1:47861 --cors-headers Authorization,Content-Type "
    L"--no-webui --sleep-idle-seconds 120 --image-min-tokens 1024 --api-key ");
 int pos=lstrlenW(aiArg);
 for(int i=0;i<16;i++){
   aiArg[pos+2*i]=aiKey[2*i]=hex[key[i]>>4];
   aiArg[pos+2*i+1]=aiKey[2*i+1]=hex[key[i]&15];
 }
 aiArg[pos+32]=0;
 struct{H process,thread;U pid,tid;} pi;
 startup[0]=sizeof(startup);
 if(!CreateProcessW(aiPath,aiArg,0,0,0,0x08000004,0,aiRoot,startup,&pi))return 0;
 if(!AssignProcessToJobObject(aiJob,pi.process)||ResumeThread(pi.thread)==0xffffffffU){
   TerminateProcess(pi.process,1);CloseHandle(pi.thread);CloseHandle(pi.process);return 0;
 }
 CloseHandle(pi.thread);aiProcess=pi.process;return 1;
}
#else
static int fakePresent,fakeStarted;
static int aiPresent(void){return fakePresent;}
static int aiRunning(void){return fakeStarted;}
static int startAI(void){return fakeStarted=fakePresent;}
#endif

// Desktop integration. Only one verified local library root. HTTP input is never
// interpreted as a command, drive, executable path or arbitrary filesystem path.
// DLL KERNEL32
extern int MoveFileW(const W*,const W*);
// DLL SHELL32
extern H SHBrowseForFolderW(H);
extern int SHGetPathFromIDListW(H,W*);
// DLL COMDLG32
extern int GetOpenFileNameW(H);
// DLL OLE32
extern int OleInitialize(H);
extern void CoTaskMemFree(H);
// DLL ADVAPI32
extern L RegGetValueW(H,const W*,const W*,U,U*,H,U*);
extern L RegSetKeyValueW(H,const W*,const W*,U,const void*,U);
static int fsResult;
static const W *fsMessage;
static W fields[4][261];
static int parseParts(const char*s,int count){
 for(int k=0;k<count;k++){
  if(*s++!='/')return 0;
  int n=0;
  while(*s&&*s!=' '&&*s!='/'){
   if(n>=250)return 0;
   U v=0;
   for(int j=0;j<4;j++){
    char c=*s++;if(!((c>='0'&&c<='9')||(c>='a'&&c<='f')))return 0;
    v=(v<<4)+(c>='a'?10+c-'a':c-'0');
   }
   if(v<32||v=='/'||v=='\\'||v==':'||v=='"'||v=='*'||v=='?'||v=='>'||v=='<'||v=='|')return 0;
   fields[k][n++]=v;
  }
  if(n==0||fields[k][n-1]==' '||fields[k][n-1]=='.')return 0;
  fields[k][n]=0;
 }
 return starts(s," HTTP/1.");
}
static void fsDone(int success,const W*msg){fsResult=success?1:-1;fsMessage=msg;}
#ifndef PAPERDROP_TEST
typedef struct {U len;H owner,inst;const W*filter;W*custom;U maxCustom,filterIndex;W*file;U maxFile;W*fileTitle;U maxTitle;const W*init,*title;U flags;W offset,ext;const W*defExt;L data;H hook;const W*tmpl;H reserved;U res,extra;} Pick;
typedef struct {H owner,pidl;W*display;const W*title;U flags;H callback;L data;int image;} Browse;
_Static_assert(sizeof(Pick)==152&&sizeof(Browse)==64,"dialog ABI");
static Pick op;
static Browse browse;
static W rootPath[1100],candidate[1100],friendly[1100],pdfApp[1100],path1[1900],path2[1900],lineArg[3400];
static const W regkey[]=L"Software\\PaperDrop";
#define CURRENTUSER ((H)(L)-2147483647)
static void readPref(const W*key,W*data){U size=2198;if(RegGetValueW(CURRENTUSER,regkey,key,2,0,data,&size))data[0]=0;data[1099]=0;}
static void savePref(const W*key,const W*data){RegSetKeyValueW(CURRENTUSER,regkey,key,1,data,(lstrlenW(data)+1)*2);}
static int drive(const W*p){return ((p[0]>='A'&&p[0]<='Z')||(p[0]>='a'&&p[0]<='z'))&&p[1]==':'&&p[2]=='\\';}
static int regular(const W*p,int directory){
 U a=GetFileAttributesW(p);return a!=0xffffffffU&&!(a&0x400)&&!!(a&16)==directory;
}
static int ends(const W*p,const W*ext){int n=lstrlenW(p)-lstrlenW(ext);return n>0&&!lstrcmpiW(p+n,ext);}
static const W*viewerName(void){
 const W*p=pdfApp;for(int i=0;pdfApp[i];i++)if(pdfApp[i]=='\\')p=pdfApp+i+1;return p;
}
static void pickViewer(void){
 candidate[0]=0;
 op.len=sizeof(op);op.owner=hwnd;op.filter=L"PDF 阅读器 (*.exe)\0*.exe\0";op.file=candidate;op.maxFile=1099;
 op.title=L"选择信任的 PDF 阅读器程序（.exe）";op.flags=0x0008180c;
 if(!GetOpenFileNameW(&op)){fsDone(0,L"未选择阅读器，已保留原设置");return;}
 if(!drive(candidate)||!ends(candidate,L".exe")||!regular(candidate,0)){fsDone(0,L"请选择本机已安装的 PDF 阅读器");return;}
 lstrcpyW(pdfApp,candidate);savePref(L"Reader",pdfApp);fsDone(1,viewerName());
}
static int prove(const W*p){
 if(!drive(p)||!regular(p,1))return 0;
 lstrcpyW(path1,p);lstrcatW(path1,L"\\.pd-");lstrcatW(path1,fields[0]);lstrcatW(path1,L".tmp");
 return regular(path1,0);
}
static void bindRoot(void){
 if(lstrlenW(fields[0])!=32)return;
 for(int i=0;i<32;i++){W c=fields[0][i];if(!((c>='0'&&c<='9')||(c>='a'&&c<='f')))return;}
 readPref(L"Library",candidate);
 if(!prove(candidate)){
   browse.owner=hwnd;browse.display=friendly;browse.title=L"为重命名和桌面阅读器定位论文根目录。请选中包含所有课题的同一文件夹。";browse.flags=0x51;
   H p=SHBrowseForFolderW(&browse);if(!p){fsDone(0,L"未选择论文根目录");return;}
   int ok=SHGetPathFromIDListW(p,candidate);CoTaskMemFree(p);
   if(!ok||!prove(candidate)){fsDone(0,L"选择的文件夹与论文根目录不一致，请重新选择相同的本地目录");return;}
   savePref(L"Library",candidate);
 }
 lstrcpyW(rootPath,candidate);fsDone(1,0);
}
static int buildPath(W*out,const W*folder,const W*file,int newFolder){
 if(!rootPath[0]||!regular(rootPath,1))return 0;
 if(folder[0]=='.'&&(newFolder||!file||lstrcmpiW(folder,L".PaperDrop-Trash")))return 0;
 lstrcpyW(out,rootPath);lstrcatW(out,L"\\");lstrcatW(out,folder);
 if(newFolder)return 1;
 if(!regular(out,1))return 0;
 if(file){
  if(!ends(file,L".pdf")||file[0]=='.')return 0;
  lstrcatW(out,L"\\");lstrcatW(out,file);
 }
 return 1;
}
static void openLocal(int system){
 if(!buildPath(path1,fields[0],fields[1],0)||!regular(path1,0)){fsDone(0,L"无法定位该 PDF，请同步课题目录");return;}
 if(system){
   int ok=(L)ShellExecuteW(hwnd,L"open",path1,0,0,1)>32;
   fsDone(ok,ok?0:L"无法启动系统默认的 PDF 阅读器");return;
 }
 if(!drive(pdfApp)||!ends(pdfApp,L".exe")||!regular(pdfApp,0)){fsDone(0,L"请在偏好设置中重新选择 PDF 阅读器");return;}
 lstrcpyW(lineArg,L"\"");lstrcatW(lineArg,pdfApp);lstrcatW(lineArg,L"\" \"");lstrcatW(lineArg,path1);lstrcatW(lineArg,L"\"");
 struct{H process,thread;U pid,tid;} pi;
 startup[0]=sizeof(startup);
 if(!CreateProcessW(pdfApp,lineArg,0,0,0,0,0,0,startup,&pi)){fsDone(0,L"阅读器启动失败，请检查应用程序");return;}
 CloseHandle(pi.process);CloseHandle(pi.thread);fsDone(1,0);
}
static void fsCommand(const char *s){
 fsDone(0,L"未完成操作，请检查文件名、路径长度、占用状态和访问权限");
 if(starts(s,"pick HTTP/")){pickViewer();return;}
 if(starts(s,"viewer HTTP/")){readPref(L"Reader",pdfApp);fsDone(1,viewerName());return;}
 if(starts(s,"bind/")&&parseParts(s+4,1)){bindRoot();return;}
 if(starts(s,"reader/")&&parseParts(s+6,2)){openLocal(0);return;}
 if(starts(s,"system/")&&parseParts(s+6,2)){openLocal(1);return;}
 if(starts(s,"rename/")&&parseParts(s+6,2)){
  if(!buildPath(path1,fields[0],0,0)||!buildPath(path2,fields[1],0,1))return;
 }else if(starts(s,"move/")&&parseParts(s+4,4)){
  if(!buildPath(path1,fields[0],fields[1],0)||!regular(path1,0)||!buildPath(path2,fields[2],fields[3],0))return;
 }else return;
 if(MoveFileW(path1,path2))fsDone(1,0);
}
#else
static void fsCommand(const char*s){
 if(starts(s,"viewer HTTP/"))fsDone(1,L"TestPDF.exe");
 else fsDone((starts(s,"rename/")&&parseParts(s+6,2))||(starts(s,"bind/")&&parseParts(s+4,1))||(starts(s,"reader/")&&parseParts(s+6,2)),0);
}
#endif

static void respond(Q s,int code,int len,const W*file){
 char*t=add(header,code==200?"HTTP/1.1 200 OK\r\n":code==204?"HTTP/1.1 204 No Content\r\n":"HTTP/1.1 404 Not Found\r\n");
 t=add(t,"Connection: close\r\nCache-Control: no-store\r\nX-Frame-Options: DENY\r\nCross-Origin-Resource-Policy: same-origin\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nContent-Length: ");
 t=decimal(t,len);
 t=add(t,shown?"\r\nX-Ball: 1":"\r\nX-Ball: 0");
 if(fsResult){
   t=add(t,fsResult==1?"\r\nX-Paper: ok":"\r\nX-Paper: error");
   if(fsMessage){
    t=add(t,"\r\nX-Value: ");
    for(const W*m=fsMessage;*m;m++)for(int k=12;k>=0;k-=4)*t++=hex[(*m>>k)&15];
   }
   fsResult=0;fsMessage=0;
 }
 if(modelReply){
   t=add(t,"\r\nX-Model: ");
   if(aiRunning()){
     t=add(t,"running");
     if(modelReply==2){t=add(t,"\r\nX-OCR-Key: ");t=add(t,aiKey);}
   }else t=add(t,aiPresent()?(modelReply==2?"failed":"ready"):"missing");
   modelReply=0;
 }
 if(file){
  const W*base=file;
  for(;*file;file++)if(*file=='\\'||*file=='/')base=file+1;
  int size=WideCharToMultiByte(65001,0,base,-1,fileName,sizeof(fileName),0,0);
  t=add(t,"\r\nContent-Type: application/pdf\r\nX-Name: ");
  for(int i=0;i<size-1;i++){U v=(byte)fileName[i];*t++='%';*t++=hex[v>>4];*t++=hex[v&15];}
 }else t=add(t,"\r\nContent-Type: text/html; charset=utf-8");
 t=add(t,"\r\n\r\n");emit(s,header,t-header);
}
static void serve(Q sock){
 int used=0,complete=0,deadline=1600,sendtime=20000;
 setsockopt(sock,65535,0x1006,&deadline,4);setsockopt(sock,65535,0x1005,&sendtime,4);
 while(used<8191&&!complete){
  int got=recv(sock,request+used,8191-used,0);if(got<=0)return;
  int start=used<3?0:used-3;used+=got;request[used]=0;
  for(int i=start;i<=used-4;i++)if(starts(request+i,"\r\n\r\n")){complete=1;break;}
 }
 if(!complete||used<40||!starts(request,"GET /")||!starts(request+5,token)){respond(sock,404,0,0);return;}
 const char*path=request+38;
 if(starts(path," HTTP/1.")){
  respond(sock,200,htmlEnd-htmlStart,0);emit(sock,(char*)htmlStart,htmlEnd-htmlStart);return;
 }
 if(starts(path,"show HTTP/"))PostMessageW(hwnd,0x8102,1,0);
 else if(starts(path,"hide HTTP/"))PostMessageW(hwnd,0x8102,0,0);
 else if(starts(path,"fs/")){fsCommand(path+3);}
 else if(starts(path,"model-state HTTP/")){modelReply=1;}
 else if(starts(path,"model-start HTTP/")){modelReply=2;startAI();}
 else if(starts(path,"ack HTTP/")){if(back!=front)front++;}
 else if(starts(path,"next HTTP/")){
  while(back!=front){
   W*file=paths[front&255];
   H f=CreateFileW(file,0x80000000,1,0,3,0x80,0);
   if((L)f!=-1){
    L length;
    if(GetFileSizeEx(f,&length)&&length>0&&length<=188743680){
      respond(sock,200,length,file);U n;
      while(ReadFile(f,data,sizeof(data),&n,0)&&n)if(!emit(sock,data,n))break;
      CloseHandle(f);return;
    }CloseHandle(f);
   }
   front++;PostMessageW(hwnd,0x8103,0,0);
  }
 }else {respond(sock,404,0,0);return;}
 respond(sock,204,0,0);
}
static U server(H ignored){
 OleInitialize(0);
 for(;;){Q s=accept(listener,0,0);if(s==(Q)-1){Sleep(80);continue;}serve(s);shutdown(s,1);closesocket(s);}
 return 0;
}
static H located;static int launched;
static int match(H w,L unused){
 if(w==hwnd||!IsWindowVisible(w))return 1;
 W title[220];if(GetWindowTextW(w,title,220)<9)return 1;
 const W *s=L"BibblePaper · 桌面课题库";int i=0;
 while(s[i]&&s[i]==title[i])i++;
 if(!s[i]){located=w;return 0;}return 1;
}
static int browser(const W*env,const W*path){
 U n=GetEnvironmentVariableW(env,exe,800);if(!n||n>=800)return 0;
 lstrcatW(exe,path);if(GetFileAttributesW(exe)==0xffffffffU)return 0;
 return (L)ShellExecuteW(0,L"open",exe,arg,0,1)>32;
}
static void openUI(void){
 located=0;if(launched)EnumWindows(match,0);launched=1;
 if(located){if(IsIconic(located))ShowWindow(located,9);SetForegroundWindow(located);return;}
 if(browser(L"ProgramFiles(x86)",L"\\Microsoft\\Edge\\Application\\msedge.exe")||
    browser(L"ProgramFiles",L"\\Microsoft\\Edge\\Application\\msedge.exe")||
    browser(L"ProgramFiles",L"\\Google\\Chrome\\Application\\chrome.exe")||
    browser(L"LOCALAPPDATA",L"\\Google\\Chrome\\Application\\chrome.exe"))return;
 ShellExecuteW(0,L"open",url,0,0,1);
}
static void toggle(int enabled){
 shown=enabled; ShowWindow(hwnd,enabled?8:0);
 if(enabled)UpdateWindow(hwnd);
}
static void menu(void){
 Point p;GetCursorPos(&p);H m=CreatePopupMenu();
 AppendMenuW(m,0,1,L"打开 BibblePaper");AppendMenuW(m,0,2,shown?L"隐藏悬浮球":L"显示悬浮球");
 AppendMenuW(m,0x800,0,0);AppendMenuW(m,0,3,L"退出桌面助手");
 SetForegroundWindow(hwnd);int k=TrackPopupMenu(m,0x182,p.x,p.y,0,hwnd,0);DestroyMenu(m);
 if(k==1)openUI();
 if(k==2)toggle(!shown);
 if(k==3){Shell_NotifyIconW(2,&tray);ExitProcess(0);}
}
static void dropped(H drop){
 U n=DragQueryFileW(drop,0xffffffff,0,0),good=0;
 for(U i=0;i<n&&back-front<256;i++){
  U length=DragQueryFileW(drop,i,0,0);if(length<6||length>=1024)continue;
  W*file=paths[back&255];U r=DragQueryFileW(drop,i,file,1024);
  if(r!=length||file[1]!=':'||file[2]!='\\'||lstrcmpiW(file+length-4,L".pdf")!=0)continue;
  if(GetFileAttributesW(file)&0x10)continue;
  back++;good++;
 }
 DragFinish(drop);if(good)openUI();
 if(good<n)MessageBoxW(hwnd,L"部分文件未加入队列。请使用本地 PDF，每批最多 256 篇。",L"BibblePaper",0x40);
}
static Point first;static Rect initial;static int down,moved;
static L proc(H w,U msg,Q a,L b){
 switch(msg){
  case 0xf:{Q paint[16];H dc=BeginPaint(w,paint);DrawIconEx(dc,0,0,ballIcon,sz,sz,0,0,3);EndPaint(w,paint);return 0;}
  case 0x201:GetCursorPos(&first);GetWindowRect(w,&initial);SetCapture(w);down=1;moved=0;return 0;
  case 0x200:if(down){
   Point p;GetCursorPos(&p);int dx=p.x-first.x,dy=p.y-first.y;
   if(dx*dx+dy*dy>16)moved=1;
   if(moved)SetWindowPos(w,(H)-1,initial.l+dx,initial.t+dy,0,0,0x11);
  }return 0;
  case 0x202:if(down){down=0;ReleaseCapture();if(!moved)openUI();}return 0;
  case 0x215:down=0;return 0;
  case 0x205:menu();return 0;
  case 0x233:dropped((H)a);return 0;
  case 0x8100:if(b==0x205)menu();if(b==0x202)openUI();return 0;
  case 0x8101:openUI();return 0;
  case 0x8102:toggle((int)a);return 0;
  case 0x8103:MessageBoxW(w,L"有文件不可读或超过 180 MB，原文件已保留。",L"BibblePaper",0x40);return 0;
  case 0x10:Shell_NotifyIconW(2,&tray);ExitProcess(0);return 0;
 }
 return DefWindowProcW(w,msg,a,b);
}
static void fail(void){MessageBoxW(0,L"桌面助手启动失败。请检查 47861 端口，或用 Edge 打开独立网页版本。",L"BibblePaper",0x10);ExitProcess(1);}
void entry(void){
 SetProcessDPIAware();
 H prev=FindWindowW(appClass,0);if(prev){PostMessageW(prev,0x8101,0,0);ExitProcess(0);}
 byte key[16];if(BCryptGenRandom(0,key,16,2)||WSAStartup(0x202,wsa))fail();
 for(int i=0;i<16;i++){token[2*i]=hex[key[i]>>4];token[2*i+1]=hex[key[i]&15];}token[32]='/';token[33]=0;
 lstrcpyW(url,L"http://127.0.0.1:47861/");int start=lstrlenW(url);
 for(int i=0;i<33;i++)url[start+i]=token[i];
 lstrcpyW(arg,L"--app=");lstrcatW(arg,url);lstrcatW(arg,L" --window-size=1290,890");
 listener=socket(2,1,6);
 byte addr[16]={2,0,47861/256,47861%256,127,0,0,1};
 int exclusive=1;setsockopt(listener,65535,-5,&exclusive,4);
 if(listener==(Q)-1||bind(listener,addr,16)!=0||listen(listener,10)!=0)fail();
 H instance=GetModuleHandleW(0);
 ballIcon=CreateIconFromResourceEx(iconStart,iconEnd-iconStart,1,0x30000,sz,sz,0);
 if(!ballIcon)fail();
 wc.proc=proc;wc.instance=instance;wc.icon=ballIcon;wc.cls=appClass;wc.cursor=LoadCursorW(0,(W*)32649);
 if(!RegisterClassW(&wc))fail();
 Rect area;SystemParametersInfoW(0x30,0,&area,0);
 hwnd=CreateWindowExW(0x88,appClass,L"BibblePaper",0x80000000,area.r-sz-18,area.t+(area.b-area.t)*2/3,sz,sz,0,0,instance,0);
 if(!hwnd)fail();
 SetWindowRgn(hwnd,CreateEllipticRgn(0,0,sz+1,sz+1),1);DragAcceptFiles(hwnd,1);
 tray.size=sizeof(tray);tray.hwnd=hwnd;tray.id=1;tray.flags=7;tray.callback=0x8100;tray.icon=ballIcon;
 lstrcpyW(tray.tip,L"BibblePaper · 拖入 PDF，右击查看更多选项");Shell_NotifyIconW(0,&tray);
 H worker=CreateThread(0,0,server,0,0,0);if(!worker)fail();CloseHandle(worker);
 toggle(1);openUI();
 Q msg[10];while(GetMessageW(msg,0,0,0)>0){TranslateMessage(msg);DispatchMessageW(msg);}
 Shell_NotifyIconW(2,&tray);ExitProcess(0);
}
