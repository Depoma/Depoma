export function formatJalaliDate(
    dateInput: string | Date | null | undefined,
    options?: { includeTime?: boolean }
): string {
    if (!dateInput) {
        return '—';
    }

    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

    if (Number.isNaN(date.getTime())) {
        return '—';
    }

    const formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        ...(options?.includeTime
            ? {
                hour: '2-digit',
                minute: '2-digit',
            }
            : {}),
    });

    return formatter.format(date);
}