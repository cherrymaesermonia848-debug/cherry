"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Fetch_to } from "@/utilities";
import json_route from "@/config/json_route.json";

export default function Sign_in() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setLoading(true);

    if (!email || !password) {
      setMessage("Please enter your email and password.");
      setLoading(false);
      return;
    }

    try {
      const response = await Fetch_to(json_route.auth.signin, { email, password });

      if (response.success) {
        router.push("/admin");
      } else {
        setMessage(response.message);
        setLoading(false);
      }
    } catch {
      setMessage("Could not sign in. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#eaf5ee] px-4 py-8 text-[#173624] sm:px-6 lg:px-8">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[url('/municipality-pontevedra-daylight.png')] bg-cover bg-center" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[#064e2b]/45" />

      <div className="grid w-full max-w-6xl overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-[0_24px_80px_rgba(4,45,25,0.28)] sm:rounded-[36px] lg:min-h-[650px] lg:grid-cols-[0.92fr_1.08fr]">
        <section className="relative isolate flex min-h-[230px] flex-col items-center justify-center overflow-hidden bg-[#08743b] px-6 py-8 text-center text-white sm:min-h-[270px] sm:px-10 lg:min-h-[650px] lg:px-12">
          <Image src="/municipality-pontevedra-daylight.png" alt="" fill priority sizes="(min-width: 1024px) 45vw, 100vw" className="-z-20 object-cover" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-[#064e2b]/95 via-[#08743b]/85 to-[#064e2b]/70" />
          <div className="relative z-10 flex max-w-md flex-col items-center">
            <span className="relative mb-4 size-[76px] overflow-hidden rounded-full border-[3px] border-white/90 bg-white shadow-lg sm:mb-5 sm:size-24 lg:size-32">
              <Image src="/logo.png" alt="Municipality of Pontevedra seal" fill sizes="128px" className="object-contain p-1.5" />
            </span>
            <span aria-hidden="true" className="h-px w-full bg-white/75" />
            <p className="mt-4 text-lg font-black uppercase leading-tight tracking-[0.12em] sm:text-xl lg:mt-6 lg:text-2xl">Tourism<br />SmartHeritage<br /><span className="text-2xl tracking-wide sm:text-3xl lg:text-5xl">Pontevedra</span></p>
            <p className="mt-3 max-w-sm font-serif text-sm italic leading-relaxed text-white/95 sm:mt-4 sm:text-base lg:text-lg">Discover our heritage, culture, and natural beauty.</p>
          </div>
          <svg aria-hidden="true" viewBox="0 0 1000 130" preserveAspectRatio="none" className="absolute bottom-0 left-0 h-16 w-full sm:h-20 lg:h-28">
            <path d="M0 32 C220 90 380 88 560 58 C740 28 850 28 1000 70 V130 H0Z" fill="#39a949" />
            <path d="M0 60 C190 112 390 105 575 76 C760 46 875 48 1000 88 V130 H0Z" fill="#a4d74b" />
            <path d="M0 79 C210 126 410 116 610 95 C790 76 900 70 1000 102 V130 H0Z" fill="#006b35" />
          </svg>
        </section>

        <form className="flex flex-col justify-center bg-white px-6 py-9 sm:px-10 sm:py-12 lg:px-12 xl:px-16" onSubmit={handleSubmit}>
          <div className="mx-auto w-full max-w-lg">
            <div aria-hidden="true" className="mb-3 flex items-center justify-center gap-5 text-[#08743b] sm:mb-5">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#08743b]/70" />
              <svg viewBox="0 0 48 48" className="size-9 fill-current sm:size-11"><path d="M24 43c-1-11-5-19-15-25 10 1 16 7 17 17 2-13 9-21 20-25-3 11-9 18-18 23 4-7 9-10 15-13-12 4-19 11-19 23Z" /></svg>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#08743b]/70" />
            </div>
            <h1 className="mb-8 text-center text-5xl font-black tracking-tight text-[#064e2b] sm:mb-10 sm:text-6xl">Sign In</h1>

            <label className="sr-only" htmlFor="email">Email Address</label>
            <div className="relative mb-4 sm:mb-5">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-5 top-1/2 size-6 -translate-y-1/2 fill-none stroke-[#08743b]" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
              <input
                className="h-[62px] w-full rounded-[20px] border border-[#dce5df] bg-white pl-14 pr-4 text-base text-[#183729] shadow-sm outline-none transition placeholder:text-[#89928d] hover:border-[#b8cfc0] focus:border-[#08743b] focus:ring-4 focus:ring-[#08743b]/10 sm:h-[72px] sm:pl-16 sm:text-lg"
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email Address"
              />
            </div>

            <label className="sr-only" htmlFor="password">Password</label>
            <div className="relative">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-5 top-1/2 size-6 -translate-y-1/2 fill-none stroke-[#08743b]" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3" /></svg>
              <input
                className="h-[62px] w-full rounded-[20px] border border-[#dce5df] bg-white pl-14 pr-4 text-base text-[#183729] shadow-sm outline-none transition placeholder:text-[#89928d] hover:border-[#b8cfc0] focus:border-[#08743b] focus:ring-4 focus:ring-[#08743b]/10 sm:h-[72px] sm:pl-16 sm:text-lg"
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
              />
            </div>

            <button
              className="mt-6 inline-flex h-[62px] w-full items-center justify-center gap-3 rounded-full bg-gradient-to-r from-[#08743b] to-[#006b35] px-7 text-base font-black uppercase tracking-wide text-white shadow-lg shadow-[#08743b]/15 transition hover:-translate-y-0.5 hover:from-[#075e32] hover:to-[#04522b] active:translate-y-0 sm:mt-7 sm:h-[72px] sm:text-lg"
              type="submit"
              style={{ opacity: loading ? "0.5" : "1" }}
              disabled={loading}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 fill-none stroke-current" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6" /></svg>
              {loading ? "Signing...." : "Sign In"}
            </button>

            <div className="mt-6 flex flex-col items-center gap-3 text-center sm:mt-7 sm:gap-4">
              <Link className="text-base font-semibold text-[#08743b] underline decoration-[#08743b]/60 underline-offset-4 transition hover:text-[#064e2b]" href="/auth/forgot-password">Forgot Password?</Link>
              <Link className="inline-flex min-h-10 items-center gap-2 text-base font-semibold text-[#08743b] underline decoration-[#08743b]/60 underline-offset-4 transition hover:text-[#064e2b]" href="/">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-current"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z" /></svg>
                Back to Home
              </Link>
            </div>

            {message ? <p className="mt-4 text-center text-sm font-semibold text-[#0b6d36]" role="status">{message}</p> : null}

            <div className="mt-8 flex items-center gap-3 text-[#08743b] sm:mt-10">
              <span aria-hidden="true" className="h-px flex-1 bg-[#08743b]/40" />
              <span className="whitespace-nowrap font-serif text-sm italic sm:text-base">Explore · Experience · Preserve</span>
              <span aria-hidden="true" className="h-px flex-1 bg-[#08743b]/40" />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
