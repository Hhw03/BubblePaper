// Exercise the actual C HTTP handler under Linux with mock OS file callbacks.
// Only the test fixture is used. No Windows-specific GUI calls are executed.
#define PAPERDROP_TEST 1
#define send testSend
#define recv testRecv
#define bind testBind
#define accept testAccept
#define socket testSocket
#define listen testListen
#define shutdown testShutdown
#define setsockopt testOpts
#include "../src/win.c"
#undef send
#undef recv
#undef bind
#undef accept
#undef socket
#undef listen
#undef shutdown
#undef setsockopt
#include <stdio.h>
#include <stdlib.h>
#include <sys/socket.h>
#include <arpa/inet.h>
#include <unistd.h>
#include <assert.h>
#include <string.h>
#include <signal.h>
int testOpts(Q s,int a,int b,const void*opt,int n){
 struct timeval tv={2,0};return setsockopt(s,SOL_SOCKET,b==0x1006?SO_RCVTIMEO:SO_SNDTIMEO,&tv,sizeof(tv));
}
int testSend(Q sock,const char*buf,int n,int flags){return send(sock,buf,n,flags);}
int testRecv(Q sock,char*buf,int n,int flags){return recv(sock,buf,n,flags);}
H CreateFileW(const W*path,U a,U b,H c,U d,U e,H g){return fopen("build/A.pdf","rb");}
int CloseHandle(H f){return !fclose(f);}
int ReadFile(H f,void *buf,U count,U*got,H opts){*got=fread(buf,1,count,f);return 1;}
int GetFileSizeEx(H f,L*len){fseek(f,0,SEEK_END);*len=ftell(f);rewind(f);return 1;}
int WideCharToMultiByte(U a,U b,const W*c,int d,char*s,int n,H g,H h){
 const char*title="论文测试 A.pdf";strcpy(s,title);return strlen(title)+1;
}
int PostMessageW(H w,U m,Q k,L p){if(m==0x8102)shown=k;return 1;}
int main(){
 signal(SIGPIPE,SIG_IGN);
 strcpy(token,"1234567890abcdef1234567890abcdef/");
 fakePresent=getenv("TEST_PORTABLE")!=NULL;strcpy(aiKey,"0123456789abcdef0123456789abcdef");
 paths[0][0]='A';back=1;
 int fd=socket(AF_INET,SOCK_STREAM,0);assert(fd>=0);
 struct sockaddr_in a={.sin_family=AF_INET,.sin_addr.s_addr=htonl(INADDR_LOOPBACK)};
 assert(bind(fd,(void*)&a,sizeof(a))==0);socklen_t size=sizeof(a);
 getsockname(fd,(void*)&a,&size);assert(!listen(fd,5));
 printf("http://127.0.0.1:%d/%s\n",ntohs(a.sin_port),token);fflush(stdout);
 for(;;){int c=accept(fd,0,0);serve(c);close(c);}
}
