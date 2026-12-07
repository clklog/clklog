/** 忠诚度分析五张表的行结构（接口返回的 key / value / rate） */
export interface LoyaltyRow {
  key?: string
  value?: number
  rate?: number
}

/**
 * 表格合计行（五张忠诚度子表共用）。
 * 第 1 列固定「当前汇总」；第 3 列（占比）固定为 "100%"。
 */
export function getSummaries(param: {
  // 只声明真正读到的字段，element-plus 的 TableColumnCtx<T> / T[] 都能结构化地对上
  columns: { property: string }[]
  data: LoyaltyRow[]
}): string[] {
  const { columns, data } = param
  const sums: string[] = []
  columns.forEach((column, index) => {
    if (index === 1) {
      sums[index] = '当前汇总'
      return
    }
    const values = data.map((item) =>
      Number((item as unknown as Record<string, unknown>)[column.property]),
    )
    if (!values.every((value) => isNaN(value))) {
      sums[index] = String(
        values.reduce((prev, curr) => {
          const value = Number(curr)
          if (!isNaN(value)) {
            return prev + curr
          } else {
            return prev
          }
        }, 0),
      )
    }
    if (index == 3) {
      sums[index] = '100%'
      return
    }
  })
  return sums
}
