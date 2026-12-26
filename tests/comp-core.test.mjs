// حساب المسابقات: الأوقات والنقاط والترتيب
import { test } from "node:test";
import * as C from "../js/shared/comp-core.js"; import a from "node:assert/strict";

test("أوقات المسابقة ونقاطها وترتيبها", () => {
  const ms=s=>Date.parse(s+"+03:00"), c={fd:C.dnOf("2027-02-08"),td:C.dnOf("2027-03-09"),o:1080,cl:1410,an:480,rk:{on:true,me:true,pts:true,names:true,day:true,week:true,ind:true,raht:true,top:2}};
  const D=C.dnOf;
  a.equal(C.isoOf(D("2027-02-08")),"2027-02-08"); a.equal(C.wdOf(D("2027-02-12")),5); // جمعة
  a.equal(C.openDay(c,ms("2027-02-08T17:59:59")),null); a.equal(C.openDay(c,ms("2027-02-08T18:00:00")),D("2027-02-08")); a.equal(C.openDay(c,ms("2027-02-08T23:29:59")),D("2027-02-08")); a.equal(C.openDay(c,ms("2027-02-08T23:30:00")),null);
  a.equal(C.openDay(c,ms("2027-02-07T19:00:00")),null); a.equal(C.openDay(c,ms("2027-03-10T19:00:00")),null); a.equal(C.openDay(c,ms("2027-03-09T19:00:00")),D("2027-03-09"));
  const n={...c,o:1200,cl:120}; // 20:00 - 02:00
  a.equal(C.openDay(n,ms("2027-02-09T01:59:00")),D("2027-02-08")); a.equal(C.openDay(n,ms("2027-02-09T02:00:00")),null); a.equal(C.openDay(n,ms("2027-03-10T01:00:00")),D("2027-03-09"));
  a.equal(C.openDay({...c,o:0,cl:0},ms("2027-02-09T00:00:00")),D("2027-02-09"));
  a.equal(C.lastClosed(c,ms("2027-02-08T20:00:00")),c.fd-1); a.equal(C.lastClosed(c,ms("2027-02-08T23:30:00")),c.fd); a.equal(C.lastClosed(c,ms("2027-06-01T00:00:00")),c.td);
  a.equal(C.lastAnn(c,ms("2027-02-09T07:59:00")),c.fd-1); a.equal(C.lastAnn(c,ms("2027-02-09T08:00:00")),c.fd);
  a.equal(C.annOf({...n,an:60},D("2027-02-08")),ms("2027-02-10T01:00:00")); // ساعة الإعلان قبل الإغلاق
  const y={i:"y",k:"yes",p:15}, num={i:"n",k:"num",p:2,mx:20}, one={i:"o",k:"one",o:[{i:"a",p:10},{i:"b",p:5}]}, li={i:"l",k:"list",o:[{i:"a",p:1},{i:"b",p:2.5}]}, tx={i:"t",k:"text",m:"rate",p:10}, tf={i:"f",k:"text",m:"fix",p:3};
  a.equal(C.critPts(y,0),0);a.equal(C.critPts(y,1),15);a.equal(C.critPts(num,6),12);a.equal(C.critPts(num,999),40);a.equal(C.critPts(num,-5),0);a.equal(C.critPts(num,"x"),0);a.equal(C.critPts(one,"b"),5);a.equal(C.critPts(one,"zz"),0);a.equal(C.critPts(li,["a","b","b"]),3.5);a.equal(C.critPts(tx,"نص"),0);a.equal(C.critPts(tx,"نص",7),7);a.equal(C.critPts(tx,"نص",99),10);a.equal(C.critPts(tx,"  ",9),0);a.equal(C.critPts(tf,"x"),3);
  const v={...c,vers:[{from:c.fd,crit:[y,{...num,w:[5]}]},{from:c.fd+3,crit:[{...y,p:20}]}]};
  a.equal(C.dayMax(v,c.fd),15); a.equal(C.dayPts(v,c.fd+2,{y:1}),15); a.equal(C.dayPts(v,c.fd+3,{y:1}),20); a.equal(C.dayPts(v,D("2027-02-12"),{n:5}),0);
  const mem=[["1","سامر علي خالد","أ","مستمر"],["2","وسام","أ","مستجد"],["3","نادر","ب","مستمر"],["4","زيد","ب","منقطع"],["5","قائد","","مستمر"],["6","بلا","أ","مستمر"],["7","خارج","ب","مستمر"],["8","مستثنى","ب","مستمر"]].map(([num,name,raht,status])=>({num,name,raht,status}));
  const P=C.peopleOf({join:"auto"},mem,new Set(["1","2","3","4","5","7","8"]),{7:{k:"norank"},8:{k:"out"}},new Set()); a.deepEqual(P.map(x=>x.num),["1","2","3","5","7"]);
  a.deepEqual(C.peopleOf({join:"opt"},mem,new Set(["1","2"]),{},new Set(["2"])).map(x=>x.num),["2"]);
  const f=c.fd, pts={[f]:{1:10,2:10,3:5,7:50,4:99},[f+1]:{1:1,3:5}};
  const s=C.standings(P,pts,f,f+1); a.deepEqual(s.ind.map(x=>[x.k,x.p,x.v]),[["1",1,11],["2",2,10],["3",2,10],["5",4,0]]); a.deepEqual(s.raht,[{k:"أ",v:10.5,p:1},{k:"ب",v:10,p:2}]);
  const u=C.publish(c,f+1,P,pts); a.deepEqual(u.rank.per.day.ind.map(x=>x.v),[5,1]); a.equal(u.rank.per.week.ind.length,3); a.equal(u.rank.per.week.ind[0].n,"سامر خالد"); a.ok(!u.rank.per.month&&!u.rank.per.all); a.deepEqual(u.mine["7"].per.week,{v:50}); a.deepEqual(u.mine["3"].per.week,{v:10,p:2,n:4});
  const h=C.publish({...c,rk:{on:true,week:true,ind:true,top:0}},f+1,P,pts); a.ok(!JSON.stringify(h).includes("سامر")); a.deepEqual(h.mine["1"].per,{day:{},week:{}}); a.equal(C.publish({...c,rk:{}},f,P,pts).rank,null);
  a.equal(C.spanOf({fd:0},"week",D("2027-02-12")),D("2027-02-06")); a.equal(C.spanOf({fd:0},"week",D("2027-02-13")),D("2027-02-13")); a.equal(C.spanOf({fd:0},"month",D("2027-02-12")),D("2027-02-01"));
  const fin=C.publish(c,c.td,P,pts,true); a.equal(fin.id,"final"); a.equal(fin.rank.pub,0); a.deepEqual(Object.keys(fin.rank.per),["all"]);
});
