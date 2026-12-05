"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Crosshair, Wind, Video, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

gsap.registerPlugin(ScrollTrigger);

const DJI_FEATURES = [
  { icon: Crosshair, title: "Omnidirectional Sensing", spec: "360° ActiveTrack 360°", detail: "Binocular vision sensors detect obstacles in every direction." },
  { icon: Video, title: "4K/60fps HDR Vertical", spec: "1/1.3\" CMOS · f/1.7", detail: "True vertical shooting ready for Reels and TikTok without cropping." },
  { icon: Wind, title: "Sub-249g Portability", spec: "Up to 34 min flight", detail: "Foldable airframe engineered for Philippine island travel." },
];

export function DjiScrollStory() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from(".dji-hud-card", {
        y: 28,
        opacity: 0,
        duration: 0.6,
        stagger: 0.15,
        ease: "power3.out",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 75%",
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="my-16 bg-ink py-16 text-white sm:py-24"
      aria-label="DJI Cinematic Scroll Story"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-aqua/20 pb-8">
          <div>
            <Badge variant="aqua">DJI Zone · Cinematic Telemetry</Badge>
            <h2 className="mt-3 font-heading text-3xl font-bold sm:text-4xl">
              Built for aerial storytelling.
            </h2>
          </div>
          <Link href="/shop?category=dji">
            <Button variant="secondary" className="border-aqua/40 bg-ink-2 text-white hover:border-aqua">
              Explore DJI Gear
            </Button>
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {DJI_FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="dji-hud-card rounded-card border border-aqua/25 bg-ink-2 p-6"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-6 w-6 text-aqua" />
                  <span className="font-mono text-xs text-aqua">{f.spec}</span>
                </div>
                <h3 className="mt-4 font-heading text-xl font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-dark">{f.detail}</p>
              </div>
            );
          })}
        </div>

        <p className="mt-6 flex flex-wrap items-center gap-1.5 text-xs text-muted-dark">
          <span>CAAP RPAS Reminder: Review Philippine drone regulations at</span>
          <a
            href="https://www.caap.gov.ph/rpas-regulations/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-aqua underline"
          >
            caap.gov.ph/rpas-regulations <ExternalLink className="h-3 w-3" />
          </a>
        </p>
      </div>
    </section>
  );
}

