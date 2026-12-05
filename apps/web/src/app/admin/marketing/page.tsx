"use client";

import React from "react";
import { useStore } from "@/components/providers/store-provider";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function AdminMarketingPage() {
  const { settings, updateSettings } = useStore();

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Marketing & Pop-up Builder</h1>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold">Spin-the-Orbit Reward Wheel</h2>
            <Badge variant={settings.spinWheelEnabled ? "success" : "default"}>
              {settings.spinWheelEnabled ? "Enabled" : "Off by Default"}
            </Badge>
          </div>
          <p className="mt-2 text-xs text-foreground-muted">
            Server decides outcome using weighted odds. Displays transparent odds and terms.
          </p>
          <label className="mt-4 flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={settings.spinWheelEnabled}
              onChange={(e) => updateSettings({ spinWheelEnabled: e.target.checked })}
            />
            Enable Spin-the-Orbit Pop-up
          </label>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold">Recent-Order Toast</h2>
            <Badge variant={settings.recentOrderToastEnabled ? "success" : "default"}>
              {settings.recentOrderToastEnabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>
          <p className="mt-2 text-xs text-foreground-muted">
            Displays anonymized real orders only. Never fabricates buyers.
          </p>
          <label className="mt-4 flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={settings.recentOrderToastEnabled}
              onChange={(e) => updateSettings({ recentOrderToastEnabled: e.target.checked })}
            />
            Enable Real-Order Toast
          </label>
        </Card>
      </div>
    </div>
  );
}

