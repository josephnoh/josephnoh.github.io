// GitHub 의 공개 활동 자료를 받아 dist/index.html 을 만든다. 활동 날짜와 횟수만 쓴다
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const c = JSON.parse(readFileSync("config.json", "utf8"));
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN 이 필요합니다");

const q = `query($login:String!){user(login:$login){
  contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel weekday}}}}}}`;
const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": "profile-page" },
  body: JSON.stringify({ query: q, variables: { login: c.login } }),
});
const j = await res.json();
// 자료를 못 받으면 여기서 멈춘다. 그러면 지금 공개된 페이지가 그대로 남는다
if (!res.ok || j.errors || !j.data?.user) throw new Error(`GitHub 응답 오류 ${res.status}`);

// 저장소 개수: 비공개까지 세려면 본인 토큰(REPO_TOKEN, 이름표 읽기 권한만)이 필요하다. 이름은 받지 않고 개수만 받는다. 토큰이 없거나 만료되면 이 줄만 숨긴다
let repos = null;
if (process.env.REPO_TOKEN) {
  const r = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.REPO_TOKEN}`, "content-type": "application/json", "user-agent": "profile-page" },
    body: JSON.stringify({ query: "{viewer{login a:repositories(ownerAffiliations:OWNER,privacy:PUBLIC){totalCount} b:repositories(ownerAffiliations:OWNER,privacy:PRIVATE){totalCount}}}" }),
  });
  const v = (await r.json().catch(() => null))?.data?.viewer;
  if (v?.login === c.login && v.b.totalCount > 0) repos = { pub: v.a.totalCount, priv: v.b.totalCount };
  else console.log("::warning::저장소 개수를 받지 못해 숨겼습니다. REPO_TOKEN 을 확인하세요");
}

const cal = j.data.user.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap((w) => w.contributionDays);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
const link = (u) => (/^https:\/\//.test(u) ? esc(u) : "");
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// 활동 그래프
const S = 14, X0 = 30, Y0 = 20;
let cells = "", labels = "", last = -9;
cal.weeks.forEach((w, i) => {
  const first = w.contributionDays[0], m = +first.date.slice(5, 7) - 1;
  const changed = i > 0 && m !== +cal.weeks[i - 1].contributionDays[0].date.slice(5, 7) - 1;
  if (changed && i - last > 2 && i < cal.weeks.length - 1) {
    last = i;
    labels += `<text x="${X0 + i * S}" y="12">${EN[m]}</text>`;
  }
  for (const d of w.contributionDays) cells += `<rect class="l${LEVEL[d.contributionLevel] ?? 0}" x="${X0 + i * S}" y="${Y0 + d.weekday * S}" width="11" height="11" rx="2" data-d="${d.date}" data-n="${d.contributionCount}"/>`;
});
for (const [k, en] of [[1, "Mon"], [3, "Wed"], [5, "Fri"]]) labels += `<text x="0" y="${Y0 + k * S + 9}">${en}</text>`;
const W = X0 + cal.weeks.length * S, H = Y0 + 7 * S;

// 표로 보기: 달마다 합계
const months = {};
for (const d of days) months[d.date.slice(0, 7)] = (months[d.date.slice(0, 7)] ?? 0) + d.contributionCount;
const rows = Object.entries(months).reverse().map(([m, n]) => `<tr><td>${EN[+m.slice(5) - 1]} ${m.slice(0, 4)}</td><td>${n.toLocaleString("en-US")}</td></tr>`).join("");

const total = cal.totalContributions.toLocaleString("en-US");
const active = days.filter((d) => d.contributionCount > 0).length;
const week = days.slice(-7).reduce((a, d) => a + d.contributionCount, 0);
const at = new Date().toISOString();
const gh = `https://github.com/${encodeURIComponent(c.login)}`;

const ICON = {
  github: "M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.9 1.2 1.9 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.4-1.3-5.4-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3",
  blogger: "M21.976 24H2.026C.9 24 0 23.1 0 21.976V2.026C0 .9.9 0 2.025 0H22.05C23.1 0 24 .9 24 2.025v19.95C24 23.1 23.1 24 21.976 24zM12 3.975H9c-2.775 0-5.025 2.25-5.025 5.025v6c0 2.774 2.25 5.024 5.025 5.024h6c2.774 0 5.024-2.25 5.024-5.024v-3.975c0-.6-.45-1.05-1.05-1.05H18c-.524 0-.976-.45-.976-.976 0-2.776-2.25-5.026-5.025-5.026zm3.074 12H9c-.525 0-.975-.45-.975-.975s.45-.976.975-.976h6.074c.526 0 .977.45.977.976s-.45.976-.975.976zm-2.55-7.95c.527 0 .976.45.976.975s-.45.975-.975.975h-3.6c-.525 0-.976-.45-.976-.975s.45-.975.976-.975h3.6z",
  linkedin: "M20.4 20.5h-3.5v-5.6c0-1.3 0-3-1.9-3s-2.1 1.5-2.1 2.9v5.7H9.4V9h3.4v1.6c.5-.9 1.6-1.9 3.4-1.9 3.6 0 4.3 2.4 4.3 5.5v6.3zM5.3 7.4a2.1 2.1 0 1 1 0-4.1 2.1 2.1 0 0 1 0 4.1zM7.1 20.5H3.6V9h3.5v11.5zM22.2 0H1.8C.8 0 0 .8 0 1.7v20.5c0 1 .8 1.8 1.8 1.8h20.4c1 0 1.8-.8 1.8-1.8V1.7C24 .8 23.2 0 22.2 0z",
};
const icon = (href, name, d) => `<a href="${href}" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>${name}</a>`;

const v = {
  NAME: esc(c.name),
  LINKS: icon(gh, "GitHub", ICON.github) + (link(c.linkedin) ? icon(link(c.linkedin), "LinkedIn", ICON.linkedin) : "") + (link(c.blog) ? icon(link(c.blog), "Blog", ICON.blogger) : ""),
  REPOS: repos ? `<p class="more">${repos.pub + repos.priv} repositories (${repos.pub} public, ${repos.priv} private)</p>` : "",
  TOTAL: total, ACTIVE: String(active), WEEK: String(week), AT: at,
  GRAPH: `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${total} contributions in the last year">${labels}${cells}</svg>`,
  ROWS: rows,
};
// 출장 지도: trips.json 에는 지역 이름과 연·월만 적는다. 이 저장소는 공개이므로 정확한 위치나 날짜는 넣지 않는다. 기본은 서울 왕복이고, 첫 지역이 "=" 로 시작하면 적힌 경로 그대로 움직인다. 해안선(land.txt)은 Natural Earth(퍼블릭 도메인)
const trips = JSON.parse(readFileSync("trips.json", "utf8"));
for (const [m, k, ...s] of trips.trips) if (!["business", "personal"].includes(k) || !/^\d{4}-(0[1-9]|1[0-2])(\/\d{4}-(0[1-9]|1[0-2]))?$/.test(m) || !s.length || s.some((x) => !trips.places[x.replace(/^=/, "")])) throw new Error(`trips.json 확인: ${m} ${s}`);
v.LAND = readFileSync("land.txt", "utf8").trim();
v.TRIPS = JSON.stringify(trips).replace(/</g, "\\u003c");
v.TRIPJS = readFileSync("trips.js", "utf8");
v.TRIPROWS = [...trips.trips].reverse().map(([m, k, ...s]) => `<tr data-k="${k}"><td>${m.split("/").map((x) => `${EN[+x.slice(5) - 1]} ${x.slice(0, 4)}`).join(" – ")}</td><td>${s.map((x) => esc(x.replace(/^=/, ""))).join(" → ")}</td><td>${k === "business" ? "Business" : "Personal"}</td></tr>`).join("");
// 펌웨어 업데이트 실적: firmware.json 의 연도별 합계만 보여 준다. 자동으로 바뀌지 않으므로 숫자는 직접 고친다
const fw = JSON.parse(readFileSync("firmware.json", "utf8"));
const n = (x) => x.toLocaleString("en-US"), sum = (k) => fw.years.reduce((a, y) => a + y[k], 0);
if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(fw.asOf) || fw.years.some((y) => !Number.isInteger(y.updates) || !Number.isInteger(y.devices))) throw new Error("firmware.json 확인");
v.FWJOBS = n(sum("updates"));
v.FWDEVICES = n(sum("devices"));
v.FWASOF = `${EN[+fw.asOf.slice(5) - 1]} ${fw.asOf.slice(0, 4)}`;
v.FWROWS = [...fw.years.map((y) => [esc(y.label), y.updates, y.devices]), ["Total", sum("updates"), sum("devices")]].map(([l, u, d]) => `<tr><th scope="row">${l}</th><td>${n(u)}</td><td>${n(d)}</td></tr>`).join("");
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", readFileSync("template.html", "utf8").replace(/\{\{([A-Z]+)\}\}/g, (_, k) => v[k]));
console.log(`완성: 최근 1년 ${total}건, ${at}`);
