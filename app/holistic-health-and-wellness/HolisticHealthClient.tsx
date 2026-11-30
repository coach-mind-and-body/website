"use client";


import Link from 'next/link';
import { BRAND } from "@shared/brand";
import { ArrowRight, Brain, Heart, Activity, Apple, Zap, Scale } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";

export default function HolisticHealth() {
  return (
    <div className="min-h-screen bg-white">
      

      <SiteNav />

      <main>
        {/* Hero Section */}
        <section className="relative pt-24 pb-20 md:pt-32 md:pb-28 overflow-hidden bg-white border-b border-[oklch(0.95_0.01_160)]">
          <div className="absolute inset-0 pointer-events-none">
             <div className="absolute top-1/4 left-0 w-1/3 h-1/2 bg-[oklch(0.95_0.02_160)] rounded-r-full blur-3xl opacity-50"></div>
          </div>
          <div className="container relative z-10 px-4 md:px-6">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div className="space-y-8">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[oklch(0.97_0.01_160)] text-sm font-medium text-[oklch(0.40_0.02_160)]">
                  <Brain className="w-4 h-4" /> Root-Cause Healing
                </div>
                <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-[oklch(0.22_0.02_160)] leading-tight" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                  What is True Holistic Health & Wellness?
                </h1>
                <p className="text-lg md:text-xl text-[oklch(0.45_0.02_160)] leading-relaxed">
                  Holistic wellness isn't just about eating greens and doing yoga. It is the science of understanding that your metabolic health, nervous system, and daily habits are entirely interconnected.
                </p>
                <div className="flex flex-col sm:flex-row items-center gap-4 pt-4">
                  <Link href="/reclaim">
                    <Button size="lg" className="w-full sm:w-auto bg-[oklch(0.22_0.02_160)] hover:bg-[oklch(0.35_0.02_160)] text-white h-12 px-8 text-base shadow-lg rounded-full">
                      Start Your R.E.C.L.A.I.M. Journey
                    </Button>
                  </Link>
                  <Link href="/book">
                    <Button variant="outline" size="lg" className="w-full sm:w-auto h-12 px-8 text-base border-[oklch(0.22_0.02_160)] text-[oklch(0.22_0.02_160)] rounded-full hover:bg-[oklch(0.97_0.01_160)]">
                      Book a Free Call
                    </Button>
                  </Link>
                </div>
              </div>
              <div className="relative h-[400px] md:h-[500px] rounded-2xl overflow-hidden shadow-2xl">
                <img 
                  src="https://cdn.mindandbodyresetcoach.com/blog-images/the-midlife-sleep-crisis.jpg" 
                  alt="Woman practicing mindful yoga and wellness"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* The Core Pillars */}
        <section className="py-20 bg-[oklch(0.98_0.005_160)]">
          <div className="container px-4 md:px-6">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-[oklch(0.22_0.02_160)] mb-4" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                The Three Pillars of Mind & Body Reset Coaches
              </h2>
              <p className="text-[oklch(0.45_0.02_160)] text-lg">
                To achieve lasting change—whether that's sustainable weight loss, reversing burnout, or regaining your energy—we must address all three pillars simultaneously.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {[
                {
                  icon: Brain,
                  title: "Nervous System Regulation",
                  desc: "Chronic stress keeps your body in a sympathetic 'fight or flight' state, increasing cortisol, hoarding belly fat, and causing burnout.",
                  link: "/reclaim",
                  linkText: "Discover the R.E.C.L.A.I.M. System"
                },
                {
                  icon: Activity,
                  title: "Metabolic Healing",
                  desc: "Insulin resistance is the root of modern disease. By optimizing your blood sugar naturally, you can silence food noise and restore energy.",
                  link: "/unicity",
                  linkText: "Explore the Feel Great Protocol"
                },
                {
                  icon: Heart,
                  title: "Financial & Emotional Peace",
                  desc: "You cannot separate financial stress from physical health. True wellness requires peace in your mind, your body, and your bank account.",
                  link: "/financial-peace",
                  linkText: "Join Financial Peace University"
                }
              ].map((card, idx) => (
                <div key={idx} className="bg-white rounded-2xl p-8 shadow-sm hover:shadow-md transition-all border border-[oklch(0.95_0.01_160)] group">
                  <div className="w-14 h-14 rounded-xl bg-[oklch(0.97_0.01_160)] flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                    <card.icon className="w-7 h-7 text-[oklch(0.45_0.08_160)]" />
                  </div>
                  <h3 className="text-xl font-bold text-[oklch(0.22_0.02_160)] mb-3">{card.title}</h3>
                  <p className="text-[oklch(0.45_0.02_160)] mb-6 leading-relaxed">
                    {card.desc}
                  </p>
                  <Link href={card.link} className="inline-flex items-center text-[oklch(0.40_0.08_160)] font-semibold hover:text-[oklch(0.30_0.08_160)] transition-colors">
                    {card.linkText} <ArrowRight className="ml-1 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why Diets Fail (Linking to Food Quiz & Feel Great) */}
        <section className="py-24 bg-white border-y border-[oklch(0.95_0.01_160)]">
          <div className="container px-4 md:px-6">
            <div className="grid lg:grid-cols-2 gap-16 items-center max-w-6xl mx-auto">
              <div className="space-y-6">
                <h2 className="text-3xl md:text-4xl font-bold text-[oklch(0.22_0.02_160)] leading-tight" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                  Why Calorie Counting and Fad Diets Always Fail You
                </h2>
                <div className="space-y-4 text-[oklch(0.45_0.02_160)] text-lg leading-relaxed">
                  <p>
                    For decades, the fitness industry has preached "eat less, move more." But if it were that simple, we wouldn't be in the middle of a metabolic crisis.
                  </p>
                  <p>
                    When your body is heavily insulin resistant, you biologically cannot access your fat stores for energy. Your cells are starving, which is why you experience intense cravings and a sluggish metabolism, no matter how hard you restrict your eating.
                  </p>
                  <p className="font-medium text-[oklch(0.22_0.02_160)]">
                    It's not a lack of willpower. It's a hormonal imbalance.
                  </p>
                </div>
                <div className="pt-4 grid sm:grid-cols-2 gap-4">
                  <Link href="/food-quiz" className="block p-4 rounded-xl border border-[oklch(0.90_0.01_160)] hover:border-[oklch(0.45_0.08_160)] bg-[oklch(0.98_0.005_160)] hover:bg-white transition-all">
                    <Apple className="w-6 h-6 text-[oklch(0.45_0.08_160)] mb-3" />
                    <h4 className="font-bold text-[oklch(0.22_0.02_160)] mb-1">Take the Free Quiz</h4>
                    <p className="text-sm text-[oklch(0.45_0.02_160)]">Find out if insulin resistance is holding you back.</p>
                  </Link>
                  <Link href="/unicity" className="block p-4 rounded-xl border border-[oklch(0.90_0.01_160)] hover:border-[oklch(0.45_0.08_160)] bg-[oklch(0.98_0.005_160)] hover:bg-white transition-all">
                    <Zap className="w-6 h-6 text-[oklch(0.45_0.08_160)] mb-3" />
                    <h4 className="font-bold text-[oklch(0.22_0.02_160)] mb-1">The Feel Great System</h4>
                    <p className="text-sm text-[oklch(0.45_0.02_160)]">Our clinically-proven protocol to heal your metabolism.</p>
                  </Link>
                </div>
              </div>
              <div className="relative">
                <div className="absolute -inset-4 bg-[oklch(0.97_0.01_160)] rounded-[2.5rem] transform -rotate-3 z-0"></div>
                <img 
                  src="https://cdn.mindandbodyresetcoach.com/blog-images/fuel-system-reset-switching-from-sugar-to-fat-burning.jpg" 
                  alt="Healthy fresh food bowls" 
                  className="relative z-10 rounded-2xl shadow-xl w-full object-cover h-[450px]"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="py-24 bg-[oklch(0.98_0.005_160)]">
          <div className="container px-4 md:px-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <h2 className="text-3xl md:text-4xl font-bold text-[oklch(0.22_0.02_160)] leading-tight" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                What holistic health coaching for women over 40 actually covers
              </h2>
              <div className="space-y-4 text-[oklch(0.45_0.02_160)] text-lg leading-relaxed">
                <p>
                  Holistic health over 40 is not a new diet. It means looking at the whole picture: your mind, your body, and the daily habits that shape how you feel. Metabolic health, your nervous system, and those habits are connected. The coaching here works on all of them, not on calorie counting or a meal plan.
                </p>
                <p>
                  Mind work focuses on mindset, your relationship with food, and the patterns that keep you stuck, with thought work and mindset tools instead of a food list. On the body side, Lee Anne specializes in menopause, hormone health, and metabolic reset. The program includes hormonal health education tailored to your stage, including hunger, cravings, and mood. This is coaching education, not a diagnosis or a medical treatment.
                </p>
                <p>
                  Food work here is about food noise, mindful eating, and a steadier relationship with food, without extremes, guilt, or pressure. Stress already belongs on this page, including chronic stress and a nervous system stuck in fight or flight. Sleep belongs in that same picture, alongside meals, stress, and habits. Read more in{" "}
                  <Link href="/health-wellness-blog/calming-food-noise-drop-the-food-courtroom" className="font-semibold underline" style={{ color: "oklch(0.38 0.10 148)" }}>
                    How to Calm Food Noise After 40
                  </Link>{" "}
                  and{" "}
                  <Link href="/health-wellness-blog/stop-chasing-plans-lasting-health-transformation" className="font-semibold underline" style={{ color: "oklch(0.38 0.10 148)" }}>
                    Stop Chasing Plans
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-24 bg-white border-y border-[oklch(0.95_0.01_160)]">
          <div className="container px-4 md:px-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <h2 className="text-3xl md:text-4xl font-bold text-[oklch(0.22_0.02_160)] leading-tight" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                How coaching works with Lee Anne, Sara, and Brittany
              </h2>
              <div className="space-y-4 text-[oklch(0.45_0.02_160)] text-lg leading-relaxed">
                <p>
                  Mind and Body Reset is a health and life coaching practice for women over 40, led by Lee Anne Chapman, a certified life coach and certified health coach, with Sara and Brittany, certified Mind and Body Coaches. Lee Anne has raised five children and gone through menopause, and that is the season she coaches. Sara, a mom of two under two, helps women find balance with food and energy without extremes, guilt, or pressure. Brittany meets you where you are, with hormone-aware nutrition, mindset coaching, and practical lifestyle tools. Meet them on the{" "}
                  <Link href="/about" className="font-semibold underline" style={{ color: "oklch(0.38 0.10 148)" }}>
                    about page
                  </Link>
                  , or read more on the{" "}
                  <Link href="/utah-health-coach" className="font-semibold underline" style={{ color: "oklch(0.38 0.10 148)" }}>
                    Utah health coach page
                  </Link>
                  .
                </p>
                <p>
                  The practice is based in Sandy, Utah, and serves the Wasatch Front, including Sandy, Draper, Lehi, Riverton, South Jordan, and the Salt Lake area. Coaching is virtual on Google Meet. You do not need to drive to Sandy. The practice line is{" "}
                  <a href={BRAND.phoneHref} className="font-semibold underline" style={{ color: "oklch(0.38 0.10 148)" }}>
                    {BRAND.phoneDisplay}
                  </a>
                  .
                </p>
                <p>
                  Start with a free 30-minute discovery call. It is a real conversation, not a sales pitch, about whether coaching is a fit and whether 6 Habits in 6 Weeks is the right next step. After you book, Google emails a confirmation with the Meet link. If the program is a fit, it is six private 50-minute sessions with Lee Anne on Google Meet, plus email support between sessions.{" "}
                  <Link href="/book" className="font-semibold underline" style={{ color: "oklch(0.38 0.10 148)" }}>
                    Book a free discovery call
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-24 bg-[oklch(0.98_0.005_160)]">
          <div className="container px-4 md:px-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <h2 className="text-3xl md:text-4xl font-bold text-[oklch(0.22_0.02_160)] leading-tight" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                Holistic health over 40: common questions
              </h2>
              <div className="space-y-8 text-[oklch(0.45_0.02_160)] text-lg leading-relaxed">
                <div>
                  <h3 className="text-xl font-bold text-[oklch(0.22_0.02_160)] mb-3">What is holistic health over 40?</h3>
                  <p>
                    A whole-person approach to midlife health: mind, body, and daily habits together, including hormones, food noise, stress, sleep, and everyday habits. It is not another diet or calorie counting.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[oklch(0.22_0.02_160)] mb-3">What does holistic health coaching for women over 40 look like here?</h3>
                  <p>
                    Private coaching, not a meal plan. 6 Habits in 6 Weeks focuses on mindset, hormones, your relationship with food, and sustainable habits, in six 50-minute sessions with Lee Anne on Google Meet.
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[oklch(0.22_0.02_160)] mb-3">Can I work with a holistic health coach in Utah if I do not live in Sandy?</h3>
                  <p>
                    Yes. The practice is based in Sandy and serves the Wasatch Front, and coaching is virtual on Google Meet. More detail is on the{" "}
                    <Link href="/utah-health-coach" className="font-semibold underline" style={{ color: "oklch(0.38 0.10 148)" }}>
                      Utah health coach page
                    </Link>
                    .
                  </p>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[oklch(0.22_0.02_160)] mb-3">Is holistic health coaching a replacement for medical care?</h3>
                  <p>
                    No. Coaching is not a substitute for professional medical advice. Work with your healthcare provider for labs, diagnosis, and medical treatment decisions.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Read more on the blog */}
        <section className="py-20 bg-[oklch(0.97_0.01_160)]">
           <div className="container px-4 md:px-6 text-center max-w-4xl mx-auto">
             <h2 className="text-3xl font-bold text-[oklch(0.22_0.02_160)] mb-6" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
               Continue Your Holistic Education
             </h2>
             <p className="text-[oklch(0.45_0.02_160)] text-lg mb-8">
               We publish new insights on metabolic health, emotional eating, and burnout recovery regularly. 
               Check out the Mind & Body Reset Coaches Blog for the latest science-backed strategies.
             </p>
             <Link href="/health-wellness-blog">
               <Button className="bg-[oklch(0.22_0.02_160)] hover:bg-[oklch(0.35_0.02_160)] text-white h-12 px-8 text-base rounded-full">
                 Read the Blog
               </Button>
             </Link>
           </div>
        </section>

      </main>
      <SiteFooter />
    </div>
  );
}
