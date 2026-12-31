"use client"

import { memo, useEffect, useState } from "react"
import { Folder, Tag, Palette, Inbox } from "lucide-react"
import { useSettingsPersist } from "@/hooks/use-settings-persist"
import type { IFoldersSettings } from "@/lib/types/get-user-settings-response"
import {
  SettingsPageHeader,
  SettingsSection,
  SettingToggleRow,
  SettingSelectRow,
  SaveSettingsBar,
} from "./shared"
import { CATEGORY_MODES, CATEGORY_MODE_LABELS, readCategoryMode } from "@/lib/mail/mail-categories"
import { Badge } from "@/components/ui/badge"
import { FolderLabelList } from "./folder-label-list"
import { CategoryRulesList } from "./category-rules-list"

const DEFAULT_FOLDERS: IFoldersSettings = {
  use_folder_colors: true,
  inherit_parent_color: true,
}

function FoldersAndLabels({ email }: { email: string }) {
  const { settings, save, isSaving } = useSettingsPersist(email)
  const [local, setLocal] = useState<IFoldersSettings>(DEFAULT_FOLDERS)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (settings?.folders_settings) {
      setLocal(settings.folders_settings)
    }
  }, [settings?.folders_settings])

  const update = <K extends keyof IFoldersSettings>(key: K, value: IFoldersSettings[K]) => {
    setLocal((prev) => ({ ...prev, [key]: value }))
    setDirty(true)
  }

  // Off: no color is drawn, picked or inherited (follows the switch before it is saved)
  const colorsOn = local.use_folder_colors !== false

  const handleSave = () => {
    save("folders_settings", local)
    setDirty(false)
  }

  const handleReset = () => {
    if (settings?.folders_settings) {
      setLocal(settings.folders_settings)
    } else {
      setLocal(DEFAULT_FOLDERS)
    }
    setDirty(false)
  }

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-150">
      <SettingsPageHeader
        title="Folders and labels"
        description="Organize your mailbox with custom nested folders, color markers, and labels."
        icon={<Folder className="size-5" />}
        badge={<Badge variant="outline" className="text-xs font-normal">Organization</Badge>}
      />

      <div className="space-y-6">
        {/* Inbox categories: how Promotions, Social and Updates show */}
        <SettingsSection
          title="Inbox Categories"
          description="New mail is sorted into Primary, Promotions, Social and Updates when it arrives"
          icon={<Inbox className="size-4" />}
        >
          <SettingSelectRow
            label="Show categories as"
            description="Chips: a small label on each mail. Tabs: one tab per category above the inbox. Off: neither."
            value={readCategoryMode(local.inbox_categories)}
            onValueChange={(v) => update("inbox_categories", readCategoryMode(v))}
            options={CATEGORY_MODES.map((mode) => ({ value: mode, label: CATEGORY_MODE_LABELS[mode] }))}
          />
          <CategoryRulesList />
        </SettingsSection>

        {/* Folder colors */}
        <SettingsSection
          title="Folder Color Markers"
          description="Customize the visual badge colors for custom mail folders"
          icon={<Palette className="size-4" />}
        >
          <SettingToggleRow
            label="Enable custom folder colors"
            description="Display personalized colored indicator dots next to folder names in the sidebar"
            checked={local.use_folder_colors}
            onCheckedChange={(v) => update("use_folder_colors", v)}
          />
          <SettingToggleRow
            label="Inherit color from parent folder"
            description="Subfolders automatically adopt the accent color assigned to their parent directory"
            tooltip="Child folders will use the same color as their parent"
            checked={local.inherit_parent_color}
            onCheckedChange={(v) => update("inherit_parent_color", v)}
            disabled={!colorsOn}
          />
        </SettingsSection>

        {/* Folders Section */}
        <SettingsSection
          title="Your Folders"
          description="Create, rename, recolor or delete your own folders (deleting one moves its mails to the trash)"
          icon={<Folder className="size-4" />}
        >
          <FolderLabelList kind="FOLDER" colors={colorsOn} />
        </SettingsSection>

        {/* Labels Section */}
        <SettingsSection
          title="Message Labels & Tags"
          description="Tags that can be applied to any message regardless of its current folder"
          icon={<Tag className="size-4" />}
        >
          <p className="text-xs sm:text-sm text-muted-foreground px-1 pt-2">
            Labels allow you to tag messages across multiple categories without moving them from your inbox.
          </p>
          <FolderLabelList kind="LABEL" colors={colorsOn} />
        </SettingsSection>
      </div>

      <SaveSettingsBar onSave={handleSave} onReset={handleReset} show={dirty} isSaving={isSaving} />
    </div>
  )
}

export default memo(FoldersAndLabels)
