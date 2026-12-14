// Route actual native file commands to a tiny in-memory Windows test fixture.
#include "../src/win.c"
#include <assert.h>
#include <stdio.h>
#include <string.h>
#define HOME L"D:\\论文库"
#define TOPIC HOME L"\\网络导航"
#define PDF TOPIC L"\\Network Study.pdf"
#define READER L"C:\\Program Files\\PDF Reader.exe"
int lstrlenW(const W*p){int k=0;while(*p++)k++;return k;}
int lstrcmpiW(const W*a,const W*b){while(*a&&*a==*b){a++;b++;}return *a-*b;}
W*lstrcpyW(W*d,const W*s){W*o=d;while((*d++=*s++));return o;}
W*lstrcatW(W*d,const W*s){lstrcpyW(d+lstrlenW(d),s);return d;}
#define eq(p,s) (!lstrcmpiW(p,s))
static int chosen=0,renames=0,app=0,sys=0;
int CloseHandle(H h){return 1;}
int MoveFileW(const W*a,const W*b){
 if(eq(a,TOPIC)&&eq(b,HOME L"\\成本导航"))renames++;
 else if(eq(a,PDF)&&eq(b,HOME L"\\.PaperDrop-Trash\\removed.pdf"))renames++;
 else return 0;
 return 1;
}
U GetFileAttributesW(const W*p){
 if(eq(p,HOME)||eq(p,TOPIC)||eq(p,HOME L"\\.PaperDrop-Trash"))return 16;
 if(eq(p,PDF)||eq(p,READER)||eq(p,HOME L"\\.pd-0123456789abcdef0123456789abcdef.tmp"))return 128;
 if(eq(p,HOME L"\\Link"))return 0x410;
 return 0xffffffffU;
}
int GetOpenFileNameW(H h){lstrcpyW(((Pick*)h)->file,READER);return 1;}
H SHBrowseForFolderW(H h){return (H)1;}
int SHGetPathFromIDListW(H h,W*p){lstrcpyW(p,chosen?HOME:L"D:\\Downloads");return 1;}
void CoTaskMemFree(H h){}
L RegGetValueW(H h,const W*k,const W*n,U a,U*t,H v,U*s){return 2;}
L RegSetKeyValueW(H h,const W*k,const W*n,U a,const void*v,U s){return 0;}
H ShellExecuteW(H h,const W*act,const W*file,const W*a,const W*b,int n){
 assert(eq(file,PDF));sys++;return (H)33;
}
int CreateProcessW(const W*e,W*line,H a,H b,int f,U flags,H env,const W*wd,H st,H pi){
 assert(eq(e,READER)&&eq(line,L"\"" READER L"\" \"" PDF L"\""));app++;memset(pi,0,24);return 1;
}
static int call(const char*op,const W*a,const W*b,const W*c,const W*d){
 char t[4500];strcpy(t,op);
 const W*args[]={a,b,c,d};
 for(int j=0;j<4&&args[j];j++){
  strcat(t,"/");for(const W*w=args[j];*w;w++)sprintf(t+strlen(t),"%04x",*w);
 }
 strcat(t," HTTP/1.1");fsCommand(t);return fsResult;
}
int main(){
 const W*token=L"0123456789abcdef0123456789abcdef",*p=L"网络导航",*q=L"Network Study.pdf";
 assert(call("bind",token,0,0,0)==-1);
 assert(call("rename",p,L"成本导航",0,0)==-1);
 chosen=1;assert(call("bind",token,0,0,0)==1);
 assert(call("rename",p,L"成本导航",0,0)==1);
 assert(call("rename",L"Link",L"other",0,0)==-1);
 assert(call("rename",p,L"..",0,0)==-1);
 assert(call("move",p,q,L".PaperDrop-Trash",L"removed.pdf")==1);
 assert(call("reader",p,q,0,0)==-1);
 assert(call("pick",0,0,0,0)==1&&eq(fsMessage,L"PDF Reader.exe"));
 assert(call("reader",p,q,0,0)==1);
 assert(call("reader",p,L"bad.exe",0,0)==-1);
 assert(call("system",p,q,0,0)==1);
 assert(renames==2&&sys==1&&app==1);
 puts("PASS directory binding, Unicode paths, move and rename, reader selection and launch arguments (mock OS)");
}
