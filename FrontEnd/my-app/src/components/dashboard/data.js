import { useCallback, useEffect, useState } from 'react';
import axios from '../../config/axios';

const auth = () => ({ headers: { Authorization: localStorage.getItem('token') } });

// Loads staff data in parallel; each source succeeds or fails on its own.
// Values: undefined = loading, null = failed, array = loaded.
export function useStaffData({ payments = false, articles = false } = {}) {
    const [data, setData] = useState({});

    const load = useCallback(async () => {
        setData({});
        const sources = [
            ['users', '/api/user/accounts', true],
            ['posts', '/api/property/posts', true],
            ['auctions', '/api/auction/all', true],
        ];
        if (payments) sources.push(['payments', '/api/payment/get-all', true]);
        if (articles) sources.push(['articles', '/api/article/get-all', false]);
        const results = await Promise.allSettled(sources.map(([, url, withAuth]) => axios.get(url, withAuth ? auth() : undefined)));
        const next = {};
        results.forEach((r, i) => {
            const key = sources[i][0];
            next[key] = r.status === 'fulfilled' && Array.isArray(r.value.data) ? r.value.data : null;
        });
        setData(next);
    }, [payments, articles]);

    useEffect(() => {
        load();
    }, [load]);

    const approve = async (kind, id) => {
        const url = kind === 'post' ? `/api/property/approve/${id}` : `/api/auction/approve/${id}`;
        await axios.put(url, {}, auth());
        const key = kind === 'post' ? 'posts' : 'auctions';
        setData((d) => ({ ...d, [key]: (d[key] || []).map((x) => (x._id === id ? { ...x, approved: true } : x)) }));
    };

    const remove = async (kind, id) => {
        const url = kind === 'post' ? `/api/property/post-delete/${id}` : `/api/auction/delete/${id}`;
        await axios.delete(url, auth());
        const key = kind === 'post' ? 'posts' : 'auctions';
        setData((d) => ({ ...d, [key]: (d[key] || []).filter((x) => x._id !== id) }));
    };

    return { ...data, reload: load, approve, remove };
}

// Counts per key, in the order of `keys`.
export const countBy = (items, keys, pick) => keys.map((k) => (items || []).filter((x) => pick(x) === k).length);

// The last `n` calendar months (oldest first) with counts of items created in each.
export function monthlyCounts(lists, n = 6, now = new Date()) {
    const months = [];
    for (let i = n - 1; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({ y: d.getFullYear(), m: d.getMonth(), label: d.toLocaleDateString('en-IN', { month: 'short' }) });
    }
    const series = lists.map((items) =>
        months.map(({ y, m }) =>
            (items || []).filter((x) => {
                const c = x.createdAt ? new Date(x.createdAt) : null;
                return c && c.getFullYear() === y && c.getMonth() === m;
            }).length
        )
    );
    return { labels: months.map((x) => x.label), series };
}

// Brand palette for categorical charts (tokens from variables.css).
export const CHART_COLORS = ['#47703c', '#d6ae5a', '#2f6690', '#9a7326', '#8a9a8f'];
