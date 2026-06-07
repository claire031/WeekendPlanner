/**
 * 数据层中间件：从 noteConfig.js 读取配置，对外暴露组件使用的接口。
 * ─────────────────────────────────────────────
 * 不需要直接编辑这个文件。
 * 想改笔记内容或图片，请编辑 src/noteConfig.js。
 */
import { noteItems, noteTabs } from './noteConfig.js'

export { noteTabs }

export const noteFeedItems = noteItems

export const getNoteById = (noteId) =>
  noteItems.find((item) => item.id === noteId) || noteItems[0]
