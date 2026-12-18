// Floating notifications (Step 5).
//
// Pure pool logic, separate from DOM rendering: a visible cap, merging of
// repeated notifications with the same key inside a short window, and
// lifetime/age for drop-and-fade presentation.

function createNotificationPool(options = {}) {
    const maxVisible = options.maxVisible ?? 6;
    const mergeWindowSeconds = options.mergeWindowSeconds ?? 0.8;
    const lifetimeSeconds = options.lifetimeSeconds ?? 1.6;
    let notifications = [];
    let nextId = 1;

    function add(notification = {}) {
        const timeSeconds = notification.timeSeconds ?? 0;
        const key = notification.key || notification.text || 'notification';
        const existing = notifications.find((item) =>
            item.key === key &&
            timeSeconds - item.updatedAtSeconds <= mergeWindowSeconds
        );
        if (existing) {
            existing.count++;
            existing.points = (existing.points || 0) +
                (notification.points || 0);
            existing.updatedAtSeconds = timeSeconds;
            existing.x = notification.x ?? existing.x;
            existing.y = notification.y ?? existing.y;
            existing.text = formatText(existing);
            return existing;
        }
        const item = {
            id: nextId++,
            key,
            kind: notification.kind || 'info',
            label: notification.label || notification.text || '',
            points: notification.points ?? null,
            count: 1,
            x: notification.x ?? 0.5,
            y: notification.y ?? 0.5,
            createdAtSeconds: timeSeconds,
            updatedAtSeconds: timeSeconds,
        };
        item.text = formatText(item);
        notifications.push(item);
        while (notifications.length > maxVisible) {
            notifications.shift();
        }
        return item;
    }

    function formatText(item) {
        const countText = item.count > 1 ? ` x${item.count}` : '';
        const pointsText = item.points === null || item.points === undefined ?
            '' : ` ${item.points >= 0 ? '+' : ''}${Math.round(item.points)}`;
        return `${item.label}${countText}${pointsText}`;
    }

    function update(timeSeconds) {
        notifications = notifications.filter((item) =>
            timeSeconds - item.updatedAtSeconds < lifetimeSeconds
        );
        return notifications.map((item) => {
            const ageSeconds = Math.max(
                0,
                timeSeconds - item.updatedAtSeconds
            );
            const progress = Math.min(1, ageSeconds / lifetimeSeconds);
            return {
                ...item,
                ageSeconds,
                progress,
                opacity: 1 - progress,
                dropPixels: progress * 48,
            };
        });
    }

    function clear() {
        notifications = [];
    }

    return {add, update, clear, get size() { return notifications.length; }};
}

function layoutNotifications(active, width, height, stackSpacingPixels = 27) {
    let previousTop = -Infinity;
    return (active || []).map((item, index) => {
        const desiredTop = item.y * height + item.dropPixels +
            index * stackSpacingPixels;
        const topPixels = Math.max(
            desiredTop,
            previousTop + stackSpacingPixels
        );
        previousTop = topPixels;
        return {
            ...item,
            leftPixels: item.x * width,
            topPixels,
            stackIndex: index,
        };
    });
}

export {createNotificationPool, layoutNotifications};
