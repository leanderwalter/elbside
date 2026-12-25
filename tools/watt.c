// Strom von Prozessor und Grafik ohne Adminrechte (IOReport, "Energy Model"). watt <sekunden> -> JSON in Watt
#include <CoreFoundation/CoreFoundation.h>
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <mach/mach_time.h>
typedef CFDictionaryRef D;
int main(int n, char **a) {
  double sek = n > 1 ? atof(a[1]) : 5; void *h = dlopen("/usr/lib/libIOReport.dylib", RTLD_NOW); if (!h) { puts("{\"fehler\":\"lib\"}"); return 1; }
  D (*kan)(CFStringRef, CFStringRef, uint64_t, uint64_t, uint64_t) = dlsym(h, "IOReportCopyChannelsInGroup");
  void *(*sub)(void *, CFMutableDictionaryRef, CFMutableDictionaryRef *, uint64_t, CFTypeRef) = dlsym(h, "IOReportCreateSubscription");
  D (*prob)(void *, CFMutableDictionaryRef, CFTypeRef) = dlsym(h, "IOReportCreateSamples"); D (*diff)(D, D, CFTypeRef) = dlsym(h, "IOReportCreateSamplesDelta");
  CFStringRef (*name)(D) = dlsym(h, "IOReportChannelGetChannelName"), (*ein)(D) = dlsym(h, "IOReportChannelGetUnitLabel"); int64_t (*wert)(D, int32_t) = dlsym(h, "IOReportSimpleGetIntegerValue");
  D c = kan(CFSTR("Energy Model"), NULL, 0, 0, 0); if (!c) { puts("{\"fehler\":\"kanal\"}"); return 1; }
  CFMutableDictionaryRef m = CFDictionaryCreateMutableCopy(NULL, 0, c), aus = NULL; void *s = sub(NULL, m, &aus, 0, NULL); if (!s) { puts("{\"fehler\":\"abo\"}"); return 1; }
  D p = prob(s, aus, NULL); CFAbsoluteTime t = CFAbsoluteTimeGetCurrent(); usleep(sek * 1e6); D q = prob(s, aus, NULL); double dt = CFAbsoluteTimeGetCurrent() - t; D d = diff(p, q, NULL);
  CFArrayRef l = CFDictionaryGetValue(d, CFSTR("IOReportChannels")); double cpu = 0, gpu = 0, ram = 0, ane = 0;
  for (CFIndex i = 0; i < CFArrayGetCount(l); i++) { D k = CFArrayGetValueAtIndex(l, i); char b[128] = "", u[16] = ""; if (!name(k)) continue; CFStringGetCString(name(k), b, 128, kCFStringEncodingUTF8); if (ein(k)) CFStringGetCString(ein(k), u, 16, kCFStringEncodingUTF8);
    double f = strstr(u, "mJ") ? 1e-3 : strstr(u, "uJ") ? 1e-6 : strstr(u, "nJ") ? 1e-9 : 1, w = wert(k, 0) * f / dt; if (n > 2 && (w > .001 || strstr(b, "GPU") || strstr(b,"DRAM") || strstr(b,"AMC"))) fprintf(stderr, "%s %s %.3f\n", b, u, w);
    if (!strcmp(b, "CPU Energy")) cpu += w; else if (!strcmp(b, "GPU Energy")) gpu += w; else if (!strncmp(b, "DRAM", 4)) ram += w; else if (!strncmp(b, "ANE", 3)) ane += w; }
  printf("{\"cpu\":%.2f,\"gpu\":%.2f,\"ram\":%.2f}\n", cpu, gpu, ram); return 0; }
