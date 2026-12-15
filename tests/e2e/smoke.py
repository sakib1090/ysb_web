import asyncio, json
from playwright.async_api import async_playwright
import os
from mfa import pass_admin_mfa
# Run against the server build with a seeded database and demo mode on:
#   NEXT_PUBLIC_DEMO_MODE=true DEMO_LOGIN_ENABLED=true npm run build && npm start   (apps/web)
BASE=os.environ.get("BASE_URL","http://localhost:3000")
public=["/","/about/","/founders/","/founders/nusrat-jahan/","/startups/","/startups/krishilink/","/mentors/","/mentors/farhana-rahman/","/campus/","/campus/meghna-ust/","/campus/apply/","/events/","/events/delta-pitch-2027/","/awards/","/awards/nominate/","/opportunities/","/opportunities/green-delta-climate-grant/","/learn/","/learn/idea-validation-in-7-days/","/stories/","/stories/solarghor-char-lands/","/news/","/contact/","/programs/","/search/?q=agri","/policies/safeguarding/","/trust/","/login/","/register/","/onboarding/","/forgot-password/","/design-system/","/sitemap.xml"]
roles={
 "p-founder":["/dashboard/","/dashboard/profile/","/dashboard/businesses/","/dashboard/businesses/new/","/dashboard/businesses/edit/?id=FIRST_BUSINESS","/dashboard/team/","/dashboard/network/","/dashboard/mentorship/","/dashboard/events/","/dashboard/awards/","/dashboard/opportunities/","/dashboard/saved/","/dashboard/notifications/","/dashboard/settings/"],
 "p-student":["/dashboard/","/dashboard/club/","/dashboard/ideas/","/dashboard/competitions/","/dashboard/learning/","/dashboard/certificates/"],
 "p-mentor":["/dashboard/","/dashboard/requests/","/dashboard/sessions/","/dashboard/expertise/","/dashboard/mentorship/"],
 "p-investor":["/dashboard/","/dashboard/discover/"],
 "p-club":["/dashboard/","/dashboard/club/members/","/dashboard/club/committee/","/dashboard/club/market/","/dashboard/club/reports/"],
 "p-faculty":["/dashboard/"],
 "p-district":["/dashboard/","/dashboard/region/campuses/","/dashboard/region/reports/"],
 "p-division":["/dashboard/","/dashboard/region/campuses/"],
 "p-admin":["/admin/","/admin/users/","/admin/verification/","/admin/campus/","/admin/events/","/admin/awards/","/admin/jury/","/admin/mentors/","/admin/content/","/admin/reports/","/admin/analytics/","/admin/audit/","/admin/settings/"],
}
async def main():
    bad=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--no-sandbox"])
        ctx=await b.new_context(viewport={"width":1280,"height":900})
        pg=await ctx.new_page()
        errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)[:200]))
        pg.on("console",lambda m: errs.append("console: "+m.text[:200]) if m.type=="error" and "404" not in m.text else None)
        async def visit(u):
            errs.clear()
            r=await pg.goto(BASE+u,wait_until="networkidle")
            await pg.wait_for_timeout(250)
            h1=await pg.locator("h1").first.text_content() if await pg.locator("h1").count() else "(no h1)"
            status=r.status if r else 0
            if errs or status!=200: bad.append((u,status,list(errs)))
            return h1
        for u in public: await visit(u)
        for pid,urls in roles.items():
            await ctx.clear_cookies()
            await pg.goto(BASE+"/login/",wait_until="networkidle")
            idx={"p-founder":0,"p-student":1,"p-mentor":2,"p-investor":3,"p-club":4,"p-faculty":5,"p-district":6,"p-division":7,"p-admin":8}[pid]
            await pg.locator("ul li button").nth(idx).click()
            await pg.wait_for_timeout(800)
            if pid=="p-admin": await pass_admin_mfa(pg,BASE)
            for u in urls:
                if "FIRST_BUSINESS" in u:
                    # Business ids are MongoDB ObjectIds: read the founder's first business from the API.
                    st=await pg.evaluate("fetch('/api/v1/me/state/').then(r=>r.json())")
                    cat=await pg.evaluate("fetch('/api/v1/catalog/').then(r=>r.json())")
                    fid=st["data"]["me"]["founderId"]
                    u=u.replace("FIRST_BUSINESS",next(b["id"] for b in cat["data"]["businesses"] if fid in b["founderIds"]))
                h=await visit(u)
                print(pid,u,"->",(h or "").strip()[:50])
        await b.close()
    print("\nPROBLEMS:",json.dumps(bad,indent=1))
asyncio.run(main())
