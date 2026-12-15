export function financialRowState(
    hasValue: boolean,
    row: { pending?: boolean; error?: string } | undefined,
    loading = false,
    error?: string | null,
): 'ready' | 'pending' | 'unavailable' {
    if (hasValue) return 'ready'
    if (error || row?.error) return 'unavailable'
    return loading || row?.pending ? 'pending' : 'unavailable'
}
