import type { Component } from 'vue'
import {
  AcademicCapIcon,
  BookOpenIcon,
  CameraIcon,
  ChatBubbleLeftRightIcon,
  GlobeAsiaAustraliaIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
  UserGroupIcon,
  WrenchScrewdriverIcon
} from '@heroicons/vue/24/outline'

const BOARD_ICONS: Record<string, Component> = {
  identification: MagnifyingGlassIcon,
  beginners: AcademicCapIcon,
  techniques: CameraIcon,
  gear: WrenchScrewdriverIcon,
  'field-reports': BookOpenIcon,
  conservation: GlobeAsiaAustraliaIcon,
  meetups: UserGroupIcon,
  announcements: MegaphoneIcon
}

/** Line icon for a forum board (the API's emoji icon is not used in the UI). */
export const boardIcon = (key?: string | null): Component => (key && BOARD_ICONS[key]) || ChatBubbleLeftRightIcon
