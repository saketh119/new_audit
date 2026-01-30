"use client"

import React, { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { ArrowLeft } from "lucide-react"

export type TabItem = {
  key: string
  label: React.ReactNode
  href?: string // Add href support for navigation
  card?: {
    title: React.ReactNode
    description?: React.ReactNode
    icon?: React.ReactNode
  }
}

export function SimpleTabs({
  tabs,
  children,
  defaultActive,
  initialMode = "tabs",
}: {
  tabs: TabItem[]
  children: React.ReactNode[]
  defaultActive?: string
  initialMode?: "cards" | "tabs"
}) {
  const router = useRouter()
  
  const [active, setActive] = useState<string | null>(
    initialMode === "cards" ? null : (defaultActive || tabs[0]?.key)
  )

  // Update active tab when defaultActive changes
  useEffect(() => {
    if (defaultActive && initialMode === "tabs") {
      setActive(defaultActive)
    }
  }, [defaultActive, initialMode])

  const activeIndex = active
    ? Math.max(0, tabs.findIndex((t) => t.key === active))
    : 0

  const handleCardClick = (tab: TabItem) => {
    if (tab.href) {
      router.push(tab.href)
    } else {
      setActive(tab.key)
    }
  }

  if (active === null) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {tabs.map((t) => (
          <Card
            key={t.key}
            className="cursor-pointer hover:shadow-lg transition-transform duration-150 hover:-translate-y-1 h-full min-h-56"
            onClick={() => handleCardClick(t)}
          >
            <CardHeader className="space-y-2 p-6">
              <CardTitle className="flex items-center gap-3 text-2xl">
                {t.card?.icon}
                {t.card?.title || t.label}
              </CardTitle>
              {t.card?.description && (
                <CardDescription className="text-sm">{t.card.description}</CardDescription>
              )}
            </CardHeader>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <Button
          variant="default"
          className="gap-2 shadow-sm"
          onClick={() => setActive(null)}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to selection
        </Button>
      </div>
      <div>{(children as any)[activeIndex]}</div>
    </div>
  )
}
