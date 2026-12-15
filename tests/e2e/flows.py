import asyncio
from playwright.async_api import async_playwright
import os
from mfa import pass_admin_mfa
# Run against `npm start` (apps/web) with a freshly seeded database and NEXT_PUBLIC_DEMO_MODE=true, DEMO_LOGIN_ENABLED=true.
B=os.environ.get("BASE_URL","http://localhost:3000")
res=[]
def ok(name,cond): res.append(("PASS" if cond else "FAIL",name)); print("PASS" if cond else "FAIL",name)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--no-sandbox"])
        pg=await (await b.new_context(viewport={"width":1280,"height":900})).new_page()
        errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
        # guard
        await pg.goto(B+"/dashboard/",wait_until="networkidle"); await pg.wait_for_timeout(600)
        ok("logged-out /dashboard redirects to login", "/login" in pg.url)
        # bad credentials
        await pg.fill("#email","nusrat@demo.ysb"); await pg.fill("#pw","wrong"); await pg.click("button[type=submit]")
        ok("invalid credentials error", await pg.get_by_text("incorrect").count()>0)
        await pg.fill("#pw","demo1234"); await pg.click("button[type=submit]"); await pg.wait_for_url("**/dashboard/**")
        ok("credential login works", "/dashboard" in pg.url)
        # directory filter
        await pg.goto(B+"/founders/",wait_until="networkidle")
        before=await pg.locator("text=/\\d+ results/").first.text_content()
        await pg.select_option("select[aria-label=Division]","sylhet")
        after=await pg.locator("text=/\\d+ results/").first.text_content()
        ok(f"founder filter changes results ({before} -> {after})", before!=after)
        await pg.select_option("select[aria-label=District]","sylhet"); 
        ok("dependent district filter", "1 results" in (await pg.locator("text=/\\d+ results/").first.text_content()))
        # connect
        await pg.goto(B+"/founders/tahsin-rahman/",wait_until="networkidle")
        await pg.get_by_role("button",name="Connect with Tahsin Rahman").click()
        ok("connect -> pending", await pg.get_by_role("button",name="Connect with Tahsin Rahman").text_content()=="Pending")
        # create business
        await pg.goto(B+"/dashboard/businesses/new/",wait_until="networkidle")
        await pg.get_by_role("button",name="Create business").click()
        ok("business form validation", await pg.get_by_text("Business name is required").count()>0)
        inputs=pg.locator("main input")
        await inputs.nth(0).fill("Nodi Fresh Fish"); await inputs.nth(1).fill("Cold-chain fish from Bhola to Dhaka")
        await pg.locator("main textarea").fill("A cold-chain logistics venture moving fresh fish from coastal landing sites to city retailers.")
        sels=pg.locator("main select")
        await sels.nth(0).select_option("Food & Beverage"); await sels.nth(3).select_option("barishal"); await sels.nth(4).select_option("bhola")
        await pg.get_by_role("button",name="Create business").click(); await pg.wait_for_url("**/dashboard/businesses/"); await pg.wait_for_timeout(300)
        ok("business created & listed", await pg.get_by_text("Nodi Fresh Fish").count()>0)
        await pg.goto(B+"/startups/",wait_until="networkidle"); await pg.fill("input[aria-label=Search]","Nodi Fresh")
        ok("new business in public directory", await pg.get_by_text("Nodi Fresh Fish").count()>0)
        # event registration
        await pg.goto(B+"/events/women-founder-meetup-sylhet/",wait_until="networkidle")
        await pg.get_by_role("button",name="Register").first.click()
        await pg.locator("[role=dialog] input[type=checkbox]").check()
        await pg.get_by_role("button",name="Confirm").click(); await pg.wait_for_timeout(300)
        ok("event registration", await pg.get_by_text("You're registered").count()>0)
        # mentorship
        await pg.goto(B+"/mentors/shirin-akhter/",wait_until="networkidle")
        await pg.get_by_role("button",name="Request mentorship").click()
        await pg.locator("[role=dialog] textarea").fill("We are launching a handloom brand and need help positioning it for diaspora buyers.")
        await pg.get_by_role("button",name="Send request").click(); await pg.wait_for_timeout(300)
        ok("mentorship request", await pg.get_by_text("Request pending").count()>0)
        # award nomination
        await pg.goto(B+"/awards/nominate/",wait_until="networkidle")
        await pg.locator("main select").nth(1).select_option(label="KrishiLink")
        await pg.locator("main textarea").fill("KrishiLink has onboarded smallholder farmers across the Barind tract with same-day price messages and graded buyer commitments.")
        for cb in await pg.locator("main input[type=checkbox]").all(): await cb.check()
        await pg.get_by_role("button",name="Submit nomination").click(); await pg.wait_for_url("**/dashboard/awards/")
        ok("award nomination tracked", await pg.get_by_text("KrishiLink").count()>0)
        # role switch
        await pg.goto(B+"/dashboard/",wait_until="networkidle")
        await pg.locator("aside button:has-text('Nusrat Jahan')").first.click()
        await pg.get_by_role("button",name="Co-Founder").click(); await pg.wait_for_timeout(400)
        ok("role switch", await pg.locator("aside").get_by_text("Co-Founder").count()>0)
        # non-admin to admin
        await pg.goto(B+"/admin/",wait_until="networkidle"); await pg.wait_for_timeout(300)
        ok("non-admin blocked from /admin", await pg.get_by_text("don't have access").count()>0)
        # notifications mark all
        await pg.goto(B+"/dashboard/notifications/",wait_until="networkidle")
        await pg.get_by_role("button",name="Mark all as read").click()
        ok("mark all read", await pg.get_by_role("tab",name="Unread 0").count()>0)
        # admin verify new business
        await pg.goto(B+"/login/",wait_until="networkidle"); await pg.locator("ul li button").nth(8).click(); await pg.wait_for_url("**/admin/**"); await pass_admin_mfa(pg,B)
        await pg.goto(B+"/admin/verification/",wait_until="networkidle"); await pg.get_by_role("tab",name="Businesses").click()
        row=pg.locator("tr",has_text="Nodi Fresh Fish"); await row.get_by_role("button").click()
        await pg.get_by_role("button",name="Approve & verify").click(); await pg.wait_for_timeout(300)
        ok("admin verified business", await pg.locator("tr",has_text="Nodi Fresh Fish").get_by_text("Verified").count()>0)
        await pg.goto(B+"/admin/audit/",wait_until="networkidle")
        ok("audit entry recorded", await pg.locator("tr",has_text="Nodi Fresh Fish").count()>0)
        # campus application flow -> admin approve
        await pg.goto(B+"/admin/campus/",wait_until="networkidle")
        c=pg.locator("div",has_text="JBS Startup Society").filter(has=pg.get_by_role("button",name="Approve")).last
        await c.get_by_role("button",name="Approve").click(); await pg.wait_for_timeout(300)
        ok("campus application approved", await pg.get_by_text("Approved").count()>0)
        # language
        await pg.goto(B+"/",wait_until="networkidle"); await pg.get_by_role("button",name="Switch language").first.click(); await pg.wait_for_timeout(300)
        ok("bangla toggle", "উদ্যোগ" in (await pg.locator("h1").first.text_content()) and await pg.evaluate("document.documentElement.lang")=="bn")
        ok("no page errors", not errs)
        if errs: print(errs[:3])
        await b.close()
asyncio.run(main())
print(sum(1 for r in res if r[0]=="PASS"),"/",len(res))
