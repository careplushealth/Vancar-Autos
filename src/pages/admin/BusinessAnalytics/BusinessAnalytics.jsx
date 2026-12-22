import { useState, useMemo, useEffect } from 'react';
import {
    Chart as ChartJS,
    CategoryScale, LinearScale, BarElement, LineElement,
    PointElement, ArcElement, Title, Tooltip, Legend, Filler
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { getVehicleExpenses, getGeneralExpenses, getCars } from '../../../services/dataService';
import { normalizeMake, deduplicateMakes } from '../../../utils/makeUtils';
import './BusinessAnalytics.css';

ChartJS.register(
    CategoryScale, LinearScale, BarElement, LineElement,
    PointElement, ArcElement, Title, Tooltip, Legend, Filler
);

const GREEN = '#55A01F';
const GREEN_DARK = '#3d7515';
const GREEN_LIGHT = 'rgba(85, 160, 31, 0.15)';
const AMBER = '#f59e0b';
const RED = '#ef4444';
const ORANGE = '#e67e22';
const PURPLE = '#8b5cf6';
const PINK = '#ec4899';
const CYAN = '#06b6d4';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const fmt = (n) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0 }).format(n || 0);

const fmtFull = (n) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 2 }).format(n || 0);

const chartDefaults = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: { display: false },
        tooltip: {
            backgroundColor: '#0f172a',
            titleColor: '#e2e8f0',
            bodyColor: '#94a3b8',
            padding: 12,
            cornerRadius: 8,
            callbacks: {
                label: (ctx) => ` ${fmtFull(ctx.raw)}`
            }
        }
    },
    scales: {
        x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', font: { size: 11 } }
        },
        y: {
            grid: { color: 'rgba(15,23,42,0.05)' },
            ticks: {
                color: '#94a3b8',
                font: { size: 11 },
                callback: (v) => fmt(v)
            }
        }
    }
};

const EXPENSE_TYPES = [
    "All", "MOT", "Service", "Repairs", "Bodywork", "Valeting", "Tyres", "Transport", "Advertising", "Fuel", "Other"
];

export default function BusinessAnalytics() {
    const [vehicleExpenses, setVehicleExpenses] = useState(() => getVehicleExpenses());
    const [generalExpenses, setGeneralExpenses] = useState(() => getGeneralExpenses());
    const [inventoryCars, setInventoryCars] = useState(() => getCars());

    // Filters
    const [periodFilter, setPeriodFilter] = useState('all');
    const [customDays, setCustomDays] = useState('7');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [filterMake, setFilterMake] = useState('All');
    const [filterModel, setFilterModel] = useState('All');
    const [filterGenCat, setFilterGenCat] = useState('All');
    const [filterStatus, setFilterStatus] = useState('All');
    const [filterVatScheme, setFilterVatScheme] = useState('All');
    const [filterExpType, setFilterExpType] = useState('All');
    const [filterPurchaseAttribution, setFilterPurchaseAttribution] = useState('All');
    const [minRevenue, setMinRevenue] = useState('');
    const [maxRevenue, setMaxRevenue] = useState('');
    const [minProfit, setMinProfit] = useState('');
    const [maxProfit, setMaxProfit] = useState('');

    useEffect(() => {
        const reload = () => {
            setVehicleExpenses(getVehicleExpenses());
            setGeneralExpenses(getGeneralExpenses());
            setInventoryCars(getCars());
        };
        reload();
        window.addEventListener('vancar_data_updated', reload);
        return () => window.removeEventListener('vancar_data_updated', reload);
    }, []);

    const now = new Date();
    const thisYear = now.getFullYear();
    const thisMonth = now.getMonth();

    // Human-readable label for active time period
    const activePeriodLabel = useMemo(() => {
        switch (periodFilter) {
            case 'today': return 'Today';
            case 'last_3_days': return 'Last 3 Days';
            case 'last_7_days': return 'Last 7 Days';
            case 'last_14_days': return 'Last 14 Days';
            case 'last_30_days': return 'Last 30 Days';
            case 'last_3_months': return 'Last 3 Months';
            case 'last_6_months': return 'Last 6 Months';
            case 'last_12_months': return 'Last 12 Months';
            case 'this_week': return 'This Week';
            case 'this_month': return 'This Month';
            case 'last_month': return 'Last Month';
            case 'this_quarter': return 'This Quarter';
            case 'this_year': return `This Year (${thisYear})`;
            case 'custom_days': {
                const n = parseInt(customDays, 10);
                return n > 0 ? `Last ${n} Day${n === 1 ? '' : 's'}` : 'Custom Days';
            }
            case 'custom': {
                if (dateFrom && dateTo) return `${dateFrom} to ${dateTo}`;
                if (dateFrom) return `From ${dateFrom}`;
                if (dateTo) return `Up to ${dateTo}`;
                return 'Custom Date Range';
            }
            default: return 'All Time';
        }
    }, [periodFilter, customDays, dateFrom, dateTo, thisYear]);

    // Calculate helper for date comparison
    const isWithinPeriod = (dateStr) => {
        if (periodFilter === 'all') return true;
        if (!dateStr) return false;
        const d = new Date(dateStr.length === 10 ? dateStr + 'T00:00:00' : dateStr);
        if (isNaN(d.getTime())) return false;

        const startOfDaysAgo = (days) => {
            const cutoff = new Date(now);
            cutoff.setHours(0, 0, 0, 0);
            cutoff.setDate(cutoff.getDate() - Math.max(0, days - 1));
            return cutoff;
        };

        const startOfMonthsAgo = (months) => {
            const cutoff = new Date(now);
            cutoff.setHours(0, 0, 0, 0);
            cutoff.setMonth(cutoff.getMonth() - months);
            return cutoff;
        };

        if (periodFilter === 'today') {
            return d.toDateString() === now.toDateString();
        }
        if (periodFilter === 'last_3_days') {
            return d >= startOfDaysAgo(3);
        }
        if (periodFilter === 'last_7_days') {
            return d >= startOfDaysAgo(7);
        }
        if (periodFilter === 'last_14_days') {
            return d >= startOfDaysAgo(14);
        }
        if (periodFilter === 'last_30_days') {
            return d >= startOfDaysAgo(30);
        }
        if (periodFilter === 'last_3_months') {
            return d >= startOfMonthsAgo(3);
        }
        if (periodFilter === 'last_6_months') {
            return d >= startOfMonthsAgo(6);
        }
        if (periodFilter === 'last_12_months') {
            return d >= startOfMonthsAgo(12);
        }
        if (periodFilter === 'custom_days') {
            const days = parseInt(customDays, 10);
            if (!isNaN(days) && days > 0) {
                return d >= startOfDaysAgo(days);
            }
            return true;
        }
        if (periodFilter === 'this_week') {
            const startOfWeek = new Date(now);
            startOfWeek.setDate(now.getDate() - now.getDay());
            startOfWeek.setHours(0, 0, 0, 0);
            return d >= startOfWeek;
        }
        if (periodFilter === 'this_month') {
            return d.getFullYear() === thisYear && d.getMonth() === thisMonth;
        }
        if (periodFilter === 'last_month') {
            const lastM = thisMonth === 0 ? 11 : thisMonth - 1;
            const lastMY = thisMonth === 0 ? thisYear - 1 : thisYear;
            return d.getFullYear() === lastMY && d.getMonth() === lastM;
        }
        if (periodFilter === 'this_quarter') {
            const currentQuarter = Math.floor(thisMonth / 3);
            const itemQuarter = Math.floor(d.getMonth() / 3);
            return d.getFullYear() === thisYear && itemQuarter === currentQuarter;
        }
        if (periodFilter === 'this_year') {
            return d.getFullYear() === thisYear;
        }
        if (periodFilter === 'custom') {
            if (dateFrom) {
                const from = new Date(dateFrom + 'T00:00:00');
                if (d < from) return false;
            }
            if (dateTo) {
                const to = new Date(dateTo + 'T23:59:59');
                if (d > to) return false;
            }
            return true;
        }
        return true;
    };

    // Filter vehicle records strictly by selected filters
    const filteredVehicle = useMemo(() => {
        return vehicleExpenses.filter(r => {
            const normMake = normalizeMake(r.make);
            if (filterMake !== 'All' && normMake !== filterMake) return false;
            if (filterModel !== 'All' && (r.model || '').trim().toLowerCase() !== filterModel.toLowerCase()) return false;
            const isSold = r.status === 'Sold' || r.status === 'sold';
            if (filterStatus !== 'All') {
                if (filterStatus === 'Sold' && !isSold) return false;
                if (filterStatus === 'In Stock' && isSold) return false;
            }
            if (filterVatScheme !== 'All' && (r.vat_scheme || 'VAT Margin') !== filterVatScheme) return false;
            if (filterExpType !== 'All') {
                const hasType = (r.expenses || []).some(e => e.type === filterExpType);
                if (!hasType) return false;
            }
            if (filterPurchaseAttribution !== 'All') {
                const attr = r.purchase_attribution || r.purchaseAttribution || '';
                if (filterPurchaseAttribution === 'Unassigned') {
                    if (attr) return false;
                } else if (attr !== filterPurchaseAttribution) {
                    return false;
                }
            }
            const rev = parseFloat(r.selling_price || 0);
            if (minRevenue !== '' && rev < parseFloat(minRevenue)) return false;
            if (maxRevenue !== '' && rev > parseFloat(maxRevenue)) return false;

            const pL = parseFloat(r.profit_loss || 0);
            if (minProfit !== '' && pL < parseFloat(minProfit)) return false;
            if (maxProfit !== '' && pL > parseFloat(maxProfit)) return false;

            return isWithinPeriod(r.created_at);
        });
    }, [vehicleExpenses, filterMake, filterModel, filterStatus, filterVatScheme, filterExpType, filterPurchaseAttribution, minRevenue, maxRevenue, minProfit, maxProfit, periodFilter, customDays, dateFrom, dateTo]);

    // Filter general expenses
    const filteredGeneral = useMemo(() => {
        return generalExpenses.filter(r => {
            if (filterGenCat !== 'All' && r.category !== filterGenCat) return false;
            if (filterPurchaseAttribution !== 'All') {
                const attr = r.purchase_attribution || r.purchaseAttribution || '';
                if (filterPurchaseAttribution === 'Unassigned') {
                    if (attr) return false;
                } else if (attr !== filterPurchaseAttribution) {
                    return false;
                }
            }
            return isWithinPeriod(r.date);
        });
    }, [generalExpenses, filterGenCat, filterPurchaseAttribution, periodFilter, customDays, dateFrom, dateTo]);

    // Overall purchaser spend & earnings summary for comparison
    const purchaserSpendSummary = useMemo(() => {
        let abbasVehicles = 0;
        let abbasSoldCount = 0;
        let abbasVehiclesBuy = 0;
        let abbasVehiclesPrep = 0;
        let abbasGenExp = 0;
        let abbasRevenue = 0;
        let abbasNetProfit = 0;

        let mehraanVehicles = 0;
        let mehraanSoldCount = 0;
        let mehraanVehiclesBuy = 0;
        let mehraanVehiclesPrep = 0;
        let mehraanGenExp = 0;
        let mehraanRevenue = 0;
        let mehraanNetProfit = 0;

        vehicleExpenses.forEach(r => {
            if (!isWithinPeriod(r.created_at)) return;
            const carAttr = r.purchase_attribution || r.purchaseAttribution;
            const buy = parseFloat(r.buying_price || 0);
            const isSold = r.status === 'Sold' || r.status === 'sold';
            const selling = isSold ? parseFloat(r.selling_price || 0) : 0;
            const netExp = (r.expenses || []).reduce((s, e) => s + parseFloat(e.netAmount ?? e.amount ?? 0), 0);
            const scheme = r.vat_scheme || 'VAT Margin';
            let outVat = 0;
            if (isSold) {
                if (scheme === 'VAT Commercial') {
                    outVat = selling * 0.20;
                } else {
                    const margin = selling - buy - netExp;
                    outVat = margin > 0 ? margin * (1 / 6) : 0;
                }
            }
            const vehicleNetProfit = isSold ? (selling - buy - netExp - outVat) : 0;

            if (carAttr === 'Abbas purchase') {
                abbasVehicles++;
                abbasVehiclesBuy += buy;
                if (isSold) {
                    abbasSoldCount++;
                    abbasRevenue += selling;
                    abbasNetProfit += vehicleNetProfit;
                }
            } else if (carAttr === 'Mehraan purchase') {
                mehraanVehicles++;
                mehraanVehiclesBuy += buy;
                if (isSold) {
                    mehraanSoldCount++;
                    mehraanRevenue += selling;
                    mehraanNetProfit += vehicleNetProfit;
                }
            }

            (r.expenses || []).forEach(e => {
                const expAttr = e.purchase_attribution || e.purchaseAttribution || carAttr;
                const amt = parseFloat(e.amount || 0);
                if (expAttr === 'Abbas purchase') {
                    abbasVehiclesPrep += amt;
                } else if (expAttr === 'Mehraan purchase') {
                    mehraanVehiclesPrep += amt;
                }
            });
        });

        generalExpenses.forEach(r => {
            if (!isWithinPeriod(r.date)) return;
            const attr = r.purchase_attribution || r.purchaseAttribution;
            const amt = parseFloat(r.amount || 0);

            if (attr === 'Abbas purchase') {
                abbasGenExp += amt;
            } else if (attr === 'Mehraan purchase') {
                mehraanGenExp += amt;
            }
        });

        return {
            abbas: {
                count: abbasVehicles,
                soldCount: abbasSoldCount,
                buy: abbasVehiclesBuy,
                prep: abbasVehiclesPrep,
                general: abbasGenExp,
                total: abbasVehiclesBuy + abbasVehiclesPrep + abbasGenExp,
                revenue: abbasRevenue,
                netProfit: abbasNetProfit - abbasGenExp
            },
            mehraan: {
                count: mehraanVehicles,
                soldCount: mehraanSoldCount,
                buy: mehraanVehiclesBuy,
                prep: mehraanVehiclesPrep,
                general: mehraanGenExp,
                total: mehraanVehiclesBuy + mehraanVehiclesPrep + mehraanGenExp,
                revenue: mehraanRevenue,
                netProfit: mehraanNetProfit - mehraanGenExp
            }
        };
    }, [vehicleExpenses, generalExpenses, periodFilter, customDays, dateFrom, dateTo]);

    // Comprehensive Financial Metrics Audit
    const kpis = useMemo(() => {
        const soldVehicles = filteredVehicle.filter(r => r.status === 'Sold' || r.status === 'sold');
        const inStockVehicles = filteredVehicle.filter(r => r.status !== 'Sold' && r.status !== 'sold');

        // Revenue & Cost of Goods Sold (COGS)
        const totalRevenue = soldVehicles.reduce((s, r) => s + parseFloat(r.selling_price || 0), 0);
        const soldVehiclesBuyingCost = soldVehicles.reduce((s, r) => s + parseFloat(r.buying_price || 0), 0);

        // Current Stock Capital Cost (buying cost of available stock)
        const currentStockCapital = inStockVehicles.reduce((s, r) => {
            const buying = parseFloat(r.buying_price || 0);
            if (buying > 0) return s + buying;
            // Fallback to stock price from inventory if buying price not specified
            const matchedCar = inventoryCars.find(c => c.registration && r.registration && c.registration.toUpperCase() === r.registration.toUpperCase());
            const fallbackPrice = matchedCar ? parseFloat(matchedCar.price || 0) : 0;
            return s + fallbackPrice;
        }, 0);

        // Separate Sold Vehicles Expenses vs In-Stock Expenses
        let soldVehiclesExpenses = 0;
        let inStockVehiclesExpenses = 0;
        let totalReclaimableVehicleVat = 0;

        filteredVehicle.forEach(r => {
            const isSold = r.status === 'Sold' || r.status === 'sold';
            (r.expenses || []).forEach(e => {
                const net = parseFloat(e.netAmount ?? e.amount ?? 0);
                const vat = e.vatAmount !== undefined ? parseFloat(e.vatAmount || 0) : (e.calculateVat ? net * 0.20 : 0);
                const gross = e.grossAmount !== undefined ? parseFloat(e.grossAmount || 0) : (net + vat);

                if (isSold) {
                    soldVehiclesExpenses += gross;
                } else {
                    inStockVehiclesExpenses += gross;
                }
                totalReclaimableVehicleVat += vat;
            });
        });

        const totalGrossVehicleExpenses = soldVehiclesExpenses + inStockVehiclesExpenses;
        const totalGeneralExpenses = filteredGeneral.reduce((s, r) => s + parseFloat(r.amount || 0), 0);
        const totalExpenses = soldVehiclesBuyingCost + totalGrossVehicleExpenses + totalGeneralExpenses;

        // Output VAT Calculations on Sales
        let totalOutputVatMargin = 0;
        let totalOutputVatCommercial = 0;
        let totalNetProfitOnSales = 0;

        soldVehicles.forEach(r => {
            const selling = parseFloat(r.selling_price || 0);
            const buying = parseFloat(r.buying_price || 0);
            const netExp = (r.expenses || []).reduce((s, e) => s + parseFloat(e.netAmount ?? e.amount ?? 0), 0);
            const scheme = r.vat_scheme || 'VAT Margin';

            let outVat = 0;
            if (scheme === 'VAT Commercial') {
                outVat = selling * 0.20;
                totalOutputVatCommercial += outVat;
            } else {
                const margin = selling - buying - netExp;
                outVat = margin > 0 ? margin * (1 / 6) : 0;
                totalOutputVatMargin += outVat;
            }

            const pL = selling - buying - netExp - outVat;
            totalNetProfitOnSales += pL;
        });

        const grossProfit = totalRevenue - soldVehiclesBuyingCost;
        const netProfitOverall = totalNetProfitOnSales - totalGeneralExpenses;
        const vehiclesSold = soldVehicles.length;
        const avgProfitPerVehicle = vehiclesSold > 0 ? totalNetProfitOnSales / vehiclesSold : 0;

        const totalOutputVat = totalOutputVatMargin + totalOutputVatCommercial;
        const netVatPayable = totalOutputVat - totalReclaimableVehicleVat;

        return {
            totalRevenue,
            grossProfit,
            totalNetProfit: netProfitOverall,
            soldVehiclesBuyingCost,
            currentStockCapital,
            soldVehiclesExpenses,
            inStockVehiclesExpenses,
            totalGrossVehicleExpenses,
            totalGeneralExpenses,
            totalExpenses,
            vehiclesSold,
            avgProfitPerVehicle,
            totalOutputVatMargin,
            totalOutputVatCommercial,
            totalOutputVat,
            totalReclaimableVehicleVat,
            netVatPayable,
            inStockCount: inStockVehicles.length
        };
    }, [filteredVehicle, filteredGeneral, inventoryCars]);

    // Monthly Chart Data
    const monthlyChartData = useMemo(() => {
        const months = [];
        for (let i = 11; i >= 0; i--) {
            const d = new Date(thisYear, thisMonth - i, 1);
            months.push({ year: d.getFullYear(), month: d.getMonth(), label: `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear().toString().slice(2)}` });
        }

        const revenues = months.map(({ year, month }) =>
            filteredVehicle
                .filter(r => (r.status === 'Sold' || r.status === 'sold') && new Date(r.created_at).getFullYear() === year && new Date(r.created_at).getMonth() === month)
                .reduce((s, r) => s + parseFloat(r.selling_price || 0), 0)
        );

        const vehExp = months.map(({ year, month }) =>
            filteredVehicle
                .filter(r => new Date(r.created_at).getFullYear() === year && new Date(r.created_at).getMonth() === month)
                .reduce((s, r) => s + (r.expenses || []).reduce((es, e) => es + parseFloat(e.amount || 0), 0) + parseFloat(r.buying_price || 0), 0)
        );

        const genExp = months.map(({ year, month }) => {
            const ys = year.toString();
            const ms = (month + 1).toString().padStart(2, '0');
            return filteredGeneral
                .filter(r => (r.date || '').startsWith(`${ys}-${ms}`))
                .reduce((s, r) => s + parseFloat(r.amount || 0), 0);
        });

        const profits = revenues.map((rev, i) => rev - vehExp[i] - genExp[i]);

        return {
            labels: months.map(m => m.label),
            revenues, vehExp, genExp,
            totalExp: vehExp.map((v, i) => v + genExp[i]),
            profits
        };
    }, [filteredVehicle, filteredGeneral, thisYear, thisMonth]);

    // Vehicle expense breakdown
    const vehicleExpBreakdown = useMemo(() => {
        const byType = {};
        filteredVehicle.forEach(r => {
            (r.expenses || []).forEach(e => {
                byType[e.type] = (byType[e.type] || 0) + parseFloat(e.amount || 0);
            });
        });
        return Object.entries(byType).sort((a, b) => b[1] - a[1]).slice(0, 8);
    }, [filteredVehicle]);

    // General expense breakdown
    const genExpBreakdown = useMemo(() => {
        const byCat = {};
        filteredGeneral.forEach(r => {
            byCat[r.category] = (byCat[r.category] || 0) + parseFloat(r.amount || 0);
        });
        return Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 8);
    }, [filteredGeneral]);

    // Top profitable vehicles
    const topVehicles = useMemo(() =>
        filteredVehicle
            .filter(r => r.status === 'Sold' || r.status === 'sold')
            .sort((a, b) => parseFloat(b.profit_loss || 0) - parseFloat(a.profit_loss || 0))
            .slice(0, 8),
        [filteredVehicle]);

    // Lead Source Analytics
    const leadSourceAnalytics = useMemo(() => {
        const cars = getCars().filter(c => c.status === 'sold' && (c.lead_source || c.leadSource));
        const counts = {};
        let autotraderSum = 0;
        let autotraderCount = 0;

        cars.forEach(c => {
            const src = c.lead_source || c.leadSource;
            counts[src] = (counts[src] || 0) + 1;
            if (src === 'Auto Trader') {
                const days = parseInt(c.autotrader_days_advertised ?? c.autotraderDaysAdvertised);
                if (!isNaN(days) && days >= 0) {
                    autotraderSum += days;
                    autotraderCount++;
                }
            }
        });

        const sortedEntries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        const avgAutotraderDays = autotraderCount > 0 ? (autotraderSum / autotraderCount).toFixed(1) : null;

        return {
            entries: sortedEntries,
            totalSoldWithSource: cars.length,
            avgAutotraderDays,
            autotraderCount
        };
    }, []);

    // Unique standardized makes, models, and purchasers for filter
    const makes = useMemo(() => ['All', ...deduplicateMakes(vehicleExpenses.map(r => r.make))], [vehicleExpenses]);
    const models = useMemo(() => {
        const scoped = filterMake === 'All'
            ? vehicleExpenses
            : vehicleExpenses.filter(r => normalizeMake(r.make) === filterMake);
        return ['All', ...[...new Set(scoped.map(r => (r.model || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b))];
    }, [vehicleExpenses, filterMake]);
    const purchaserOptions = useMemo(() => {
        const set = new Set(['Abbas purchase', 'Mehraan purchase']);
        vehicleExpenses.forEach(r => {
            const attr = r.purchase_attribution || r.purchaseAttribution;
            if (attr) set.add(attr);
        });
        generalExpenses.forEach(r => {
            const attr = r.purchase_attribution || r.purchaseAttribution;
            if (attr) set.add(attr);
        });
        return Array.from(set);
    }, [vehicleExpenses, generalExpenses]);
    const genCats = useMemo(() => ['All', ...new Set(generalExpenses.map(r => r.category))].sort(), [generalExpenses]);

    const DONUT_COLORS = [GREEN, ORANGE, AMBER, PURPLE, PINK, CYAN, '#f97316', '#64748b'];

    // Export CSV
    const exportCSV = () => {
        const rows = [
            ['Metric', 'Value', 'Calculation Description'],
            ['Total Sales Revenue', kpis.totalRevenue.toFixed(2), 'Sum of selling prices for all sold vehicles'],
            ['Gross Profit', kpis.grossProfit.toFixed(2), 'Revenue minus purchase buying cost of sold vehicles'],
            ['Net Profit', kpis.totalNetProfit.toFixed(2), 'Gross profit minus sold car expenses, VAT liability, and general overheads'],
            ['Current Stock Capital Cost', kpis.currentStockCapital.toFixed(2), 'Total purchase cost of currently available vehicles in stock'],
            ['Sold Cars Expenses Only', kpis.soldVehiclesExpenses.toFixed(2), 'Workshop & prep expenses incurred strictly on sold vehicles'],
            ['In-Stock Vehicles Expenses', kpis.inStockVehiclesExpenses.toFixed(2), 'Workshop & prep expenses on in-stock vehicles'],
            ['General Expenses', kpis.totalGeneralExpenses.toFixed(2), 'General operational business overheads'],
            ['Vehicles Sold', kpis.vehiclesSold, 'Count of completed vehicle sales'],
            ['Average Profit Per Vehicle', kpis.avgProfitPerVehicle.toFixed(2), 'Net Profit on sold vehicles divided by vehicles sold'],
            ['Total Output VAT (Margin)', kpis.totalOutputVatMargin.toFixed(2), '1/6th VAT on margin of margin-scheme sales'],
            ['Total Output VAT (Commercial)', kpis.totalOutputVatCommercial.toFixed(2), '20% VAT on commercial vehicle sales'],
            ['Input VAT Reclaimed', kpis.totalReclaimableVehicleVat.toFixed(2), 'Reclaimable 20% VAT on qualified expense receipts'],
            ['Net VAT Payable to HMRC', kpis.netVatPayable.toFixed(2), 'Total Output VAT minus Reclaimable Input VAT']
        ];
        const csv = rows.map(r => r.map(cell => `"${cell}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `analytics-report-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const KPICard = ({ label, value, subtitle, formula, color, icon }) => (
        <div className="ba-kpi-card">
            <div className="ba-kpi-top">
                <div className="ba-kpi-icon" style={{ background: `${color}18`, color }}>
                    {icon}
                </div>
                <div className="ba-kpi-body">
                    <span className="ba-kpi-label">{label}</span>
                    <span className="ba-kpi-value">{value}</span>
                    {subtitle && <span className="ba-kpi-sub">{subtitle}</span>}
                </div>
            </div>
            {formula && (
                <div className="ba-kpi-formula">
                    <span className="ba-kpi-formula-tag">Calculated as:</span>
                    <span className="ba-kpi-formula-text">{formula}</span>
                </div>
            )}
        </div>
    );

    return (
        <div className="ba">
            {/* Header */}
            <header className="ba-header">
                <div>
                    <h1>Business Analytics</h1>
                    <p>Dynamic KPI reporting, stock capital tracking, sold car expense breakdowns, and HMRC VAT compliance.</p>
                </div>
                <button className="ba-export-btn" onClick={exportCSV}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="1" x2="12" y2="3" /></svg>
                    Export Report
                </button>
            </header>

            {/* Quick Time Period Bar */}
            <div className="ba-period-pills">
                {[
                    { id: 'all', label: 'All Time' },
                    { id: 'today', label: 'Today' },
                    { id: 'last_7_days', label: 'Last 7 Days' },
                    { id: 'last_14_days', label: 'Last 14 Days' },
                    { id: 'last_30_days', label: 'Last 30 Days' },
                    { id: 'last_3_months', label: 'Last 3 Months' },
                    { id: 'last_6_months', label: 'Last 6 Months' },
                    { id: 'last_12_months', label: 'Last 12 Months' },
                    { id: 'custom_days', label: 'Last X Days' },
                    { id: 'custom', label: 'Custom Range' }
                ].map(p => (
                    <button
                        key={p.id}
                        type="button"
                        onClick={() => setPeriodFilter(p.id)}
                        className={`ba-period-pill ${periodFilter === p.id ? 'ba-period-pill--active' : ''}`}
                    >
                        {p.label}
                    </button>
                ))}
            </div>

            {/* Filters */}
            <section className="ba-filters">
                <div className="ba-filters__group">
                    <label className="ba-filters__label">Time Period</label>
                    <select value={periodFilter} onChange={e => setPeriodFilter(e.target.value)} className="ba-filters__select">
                        <option value="all">All Time</option>
                        <option value="today">Today</option>
                        <option value="last_3_days">Last 3 Days</option>
                        <option value="last_7_days">Last 7 Days</option>
                        <option value="last_14_days">Last 14 Days</option>
                        <option value="last_30_days">Last 30 Days</option>
                        <option value="last_3_months">Last 3 Months</option>
                        <option value="last_6_months">Last 6 Months</option>
                        <option value="last_12_months">Last 12 Months</option>
                        <option value="this_week">This Week</option>
                        <option value="this_month">This Month</option>
                        <option value="last_month">Last Month</option>
                        <option value="this_quarter">This Quarter</option>
                        <option value="this_year">This Year ({thisYear})</option>
                        <option value="custom_days">Last X Days...</option>
                        <option value="custom">Custom Date Range</option>
                    </select>
                </div>
                {periodFilter === 'custom_days' && (
                    <div className="ba-filters__group">
                        <label className="ba-filters__label">Number of Days</label>
                        <input
                            type="number"
                            min="1"
                            max="3650"
                            placeholder="e.g. 5"
                            value={customDays}
                            onChange={e => setCustomDays(e.target.value)}
                            className="ba-filters__input"
                        />
                    </div>
                )}
                {periodFilter === 'custom' && (
                    <>
                        <div className="ba-filters__group">
                            <label className="ba-filters__label">From</label>
                            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="ba-filters__input" />
                        </div>
                        <div className="ba-filters__group">
                            <label className="ba-filters__label">To</label>
                            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="ba-filters__input" />
                        </div>
                    </>
                )}
                <div className="ba-filters__group">
                    <label className="ba-filters__label">Bought By (Purchaser)</label>
                    <select value={filterPurchaseAttribution} onChange={e => setFilterPurchaseAttribution(e.target.value)} className="ba-filters__select">
                        <option value="All">All Purchasers</option>
                        {purchaserOptions.map(p => (
                            <option key={p} value={p}>{p}</option>
                        ))}
                        <option value="Unassigned">Unassigned</option>
                    </select>
                </div>
                <div className="ba-filters__group">
                    <label className="ba-filters__label">Make</label>
                    <select
                        value={filterMake}
                        onChange={e => {
                            setFilterMake(e.target.value);
                            setFilterModel('All');
                        }}
                        className="ba-filters__select"
                    >
                        {makes.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                </div>
                <div className="ba-filters__group">
                    <label className="ba-filters__label">Model</label>
                    <select value={filterModel} onChange={e => setFilterModel(e.target.value)} className="ba-filters__select">
                        {models.map(mdl => <option key={mdl} value={mdl}>{mdl === 'All' ? 'All Models' : mdl}</option>)}
                    </select>
                </div>
                <div className="ba-filters__group">
                    <label className="ba-filters__label">Status</label>
                    <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="ba-filters__select">
                        <option value="All">All Statuses</option>
                        <option value="Sold">Sold Only</option>
                        <option value="In Stock">In Stock Only</option>
                    </select>
                </div>
                <div className="ba-filters__group">
                    <label className="ba-filters__label">VAT Scheme</label>
                    <select value={filterVatScheme} onChange={e => setFilterVatScheme(e.target.value)} className="ba-filters__select">
                        <option value="All">All VAT Schemes</option>
                        <option value="VAT Margin">VAT Margin</option>
                        <option value="VAT Commercial">VAT Commercial</option>
                    </select>
                </div>
                <div className="ba-filters__group">
                    <label className="ba-filters__label">Expense Type</label>
                    <select value={filterExpType} onChange={e => setFilterExpType(e.target.value)} className="ba-filters__select">
                        {EXPENSE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div className="ba-filters__group">
                    <label className="ba-filters__label">General Category</label>
                    <select value={filterGenCat} onChange={e => setFilterGenCat(e.target.value)} className="ba-filters__select">
                        {genCats.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
                <div className="ba-filters__group">
                    <label className="ba-filters__label">Min Revenue (£)</label>
                    <input type="number" placeholder="e.g. 5000" value={minRevenue} onChange={e => setMinRevenue(e.target.value)} className="ba-filters__input" />
                </div>
                <div className="ba-filters__group">
                    <label className="ba-filters__label">Min Profit (£)</label>
                    <input type="number" placeholder="e.g. 500" value={minProfit} onChange={e => setMinProfit(e.target.value)} className="ba-filters__input" />
                </div>
                {(filterMake !== 'All' || filterModel !== 'All' || filterStatus !== 'All' || filterVatScheme !== 'All' || filterExpType !== 'All' || filterGenCat !== 'All' || filterPurchaseAttribution !== 'All' || minRevenue || maxRevenue || minProfit || maxProfit || periodFilter !== 'all') && (
                    <button className="ba-clear-filters-btn" onClick={() => {
                        setPeriodFilter('all'); setCustomDays('7'); setFilterMake('All'); setFilterModel('All'); setFilterStatus('All'); setFilterVatScheme('All');
                        setFilterExpType('All'); setFilterGenCat('All'); setFilterPurchaseAttribution('All'); setMinRevenue(''); setMaxRevenue('');
                        setMinProfit(''); setMaxProfit(''); setDateFrom(''); setDateTo('');
                    }}>
                        Reset Filters
                    </button>
                )}
            </section>

            {/* Period Financial Overview Banner (What We Spent vs What We Made) */}
            <section className="ba-period-summary">
                <div className="ba-period-summary__header">
                    <div className="ba-period-summary__title">
                        <span>Financial Summary</span>
                        <span className="ba-period-summary__badge">{activePeriodLabel}</span>
                        {filterPurchaseAttribution !== 'All' && (
                            <span className="ba-period-summary__badge ba-period-summary__badge--purchaser">
                                👤 {filterPurchaseAttribution}
                            </span>
                        )}
                        {filterMake !== 'All' && (
                            <span className="ba-period-summary__badge ba-period-summary__badge--purchaser">
                                🚗 {filterMake}{filterModel !== 'All' ? ` ${filterModel}` : ''}
                            </span>
                        )}
                    </div>
                    <span className="ba-period-summary__meta">
                        {filteredVehicle.length} vehicle{filteredVehicle.length === 1 ? '' : 's'} &bull; {kpis.vehiclesSold} sold &bull; {filteredGeneral.length} general expense{filteredGeneral.length === 1 ? '' : 's'}
                    </span>
                </div>
                <div className="ba-period-summary__grid">
                    <div className="ba-period-summary__stat">
                        <span className="ba-period-summary__label">Total Made (Sales Revenue)</span>
                        <strong className="ba-period-summary__value" style={{ color: '#55A01F' }}>{fmtFull(kpis.totalRevenue)}</strong>
                        <span className="ba-period-summary__sub">From {kpis.vehiclesSold} sold vehicle{kpis.vehiclesSold === 1 ? '' : 's'}</span>
                    </div>
                    <div className="ba-period-summary__stat">
                        <span className="ba-period-summary__label">Total Expenses (All Costs)</span>
                        <strong className="ba-period-summary__value" style={{ color: '#ef4444' }}>{fmtFull(kpis.totalExpenses)}</strong>
                        <span className="ba-period-summary__sub">Buying {fmt(kpis.soldVehiclesBuyingCost)} + Prep {fmt(kpis.totalGrossVehicleExpenses)} + General {fmt(kpis.totalGeneralExpenses)}</span>
                    </div>
                    <div className="ba-period-summary__stat">
                        <span className="ba-period-summary__label">Prep & General Expenses</span>
                        <strong className="ba-period-summary__value" style={{ color: '#f59e0b' }}>{fmtFull(kpis.totalGrossVehicleExpenses + kpis.totalGeneralExpenses)}</strong>
                        <span className="ba-period-summary__sub">Vehicle prep {fmt(kpis.totalGrossVehicleExpenses)} + Overheads {fmt(kpis.totalGeneralExpenses)}</span>
                    </div>
                    <div className="ba-period-summary__stat ba-period-summary__stat--highlight">
                        <span className="ba-period-summary__label">Net Profit / Loss Made</span>
                        <strong className="ba-period-summary__value" style={{ color: kpis.totalNetProfit >= 0 ? '#55A01F' : '#ef4444' }}>
                            {kpis.totalNetProfit >= 0 ? '+' : ''}{fmtFull(kpis.totalNetProfit)}
                        </strong>
                        <span className="ba-period-summary__sub">Gross Profit: {fmt(kpis.grossProfit)}</span>
                    </div>
                </div>
            </section>

            {/* Purchaser Spend & Earnings Summary Cards */}
            <section style={{ marginBottom: '24px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '16px' }}>
                    {/* Abbas Spend Card */}
                    <div
                        onClick={() => setFilterPurchaseAttribution(prev => prev === 'Abbas purchase' ? 'All' : 'Abbas purchase')}
                        title="Click to filter analytics by Abbas purchase"
                        style={{
                            background: 'var(--color-bg-card)',
                            border: filterPurchaseAttribution === 'Abbas purchase' ? '2px solid #3b82f6' : '1px solid rgba(59, 130, 246, 0.3)',
                            borderRadius: 'var(--radius-xl)',
                            padding: '20px',
                            boxShadow: filterPurchaseAttribution === 'Abbas purchase' ? '0 0 0 3px rgba(59, 130, 246, 0.15)' : 'var(--shadow-sm)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease'
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '13px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#3b82f6' }}>
                                👤 Abbas Purchase Summary {filterPurchaseAttribution === 'Abbas purchase' ? '✓' : ''}
                            </span>
                            <span style={{ fontSize: '12px', background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', padding: '2px 8px', borderRadius: '10px', fontWeight: '600' }}>
                                {purchaserSpendSummary.abbas.count} Vehicles ({purchaserSpendSummary.abbas.soldCount} Sold)
                            </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                            <div style={{ fontSize: '24px', fontWeight: '800', color: 'var(--color-text)' }}>
                                {fmtFull(purchaserSpendSummary.abbas.total)} <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--color-text-secondary)' }}>Total Spend</span>
                            </div>
                            <div style={{ fontSize: '13px', fontWeight: '700', color: purchaserSpendSummary.abbas.netProfit >= 0 ? '#55A01F' : '#ef4444' }}>
                                Made: {fmt(purchaserSpendSummary.abbas.revenue)} ({purchaserSpendSummary.abbas.netProfit >= 0 ? '+' : ''}{fmt(purchaserSpendSummary.abbas.netProfit)} Net)
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', fontSize: '12px', borderTop: '1px solid var(--color-border)', paddingTop: '12px' }}>
                            <div>
                                <span style={{ color: 'var(--color-text-tertiary)', display: 'block', fontSize: '11px' }}>Buying Cost</span>
                                <strong>{fmt(purchaserSpendSummary.abbas.buy)}</strong>
                            </div>
                            <div>
                                <span style={{ color: 'var(--color-text-tertiary)', display: 'block', fontSize: '11px' }}>Prep Expenses</span>
                                <strong>{fmt(purchaserSpendSummary.abbas.prep)}</strong>
                            </div>
                            <div>
                                <span style={{ color: 'var(--color-text-tertiary)', display: 'block', fontSize: '11px' }}>General Overheads</span>
                                <strong>{fmt(purchaserSpendSummary.abbas.general)}</strong>
                            </div>
                        </div>
                    </div>

                    {/* Mehraan Spend Card */}
                    <div
                        onClick={() => setFilterPurchaseAttribution(prev => prev === 'Mehraan purchase' ? 'All' : 'Mehraan purchase')}
                        title="Click to filter analytics by Mehraan purchase"
                        style={{
                            background: 'var(--color-bg-card)',
                            border: filterPurchaseAttribution === 'Mehraan purchase' ? '2px solid #a855f7' : '1px solid rgba(168, 85, 247, 0.3)',
                            borderRadius: 'var(--radius-xl)',
                            padding: '20px',
                            boxShadow: filterPurchaseAttribution === 'Mehraan purchase' ? '0 0 0 3px rgba(168, 85, 247, 0.15)' : 'var(--shadow-sm)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease'
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '13px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#a855f7' }}>
                                👤 Mehraan Purchase Summary {filterPurchaseAttribution === 'Mehraan purchase' ? '✓' : ''}
                            </span>
                            <span style={{ fontSize: '12px', background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7', padding: '2px 8px', borderRadius: '10px', fontWeight: '600' }}>
                                {purchaserSpendSummary.mehraan.count} Vehicles ({purchaserSpendSummary.mehraan.soldCount} Sold)
                            </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                            <div style={{ fontSize: '24px', fontWeight: '800', color: 'var(--color-text)' }}>
                                {fmtFull(purchaserSpendSummary.mehraan.total)} <span style={{ fontSize: '12px', fontWeight: 'normal', color: 'var(--color-text-secondary)' }}>Total Spend</span>
                            </div>
                            <div style={{ fontSize: '13px', fontWeight: '700', color: purchaserSpendSummary.mehraan.netProfit >= 0 ? '#55A01F' : '#ef4444' }}>
                                Made: {fmt(purchaserSpendSummary.mehraan.revenue)} ({purchaserSpendSummary.mehraan.netProfit >= 0 ? '+' : ''}{fmt(purchaserSpendSummary.mehraan.netProfit)} Net)
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', fontSize: '12px', borderTop: '1px solid var(--color-border)', paddingTop: '12px' }}>
                            <div>
                                <span style={{ color: 'var(--color-text-tertiary)', display: 'block', fontSize: '11px' }}>Buying Cost</span>
                                <strong>{fmt(purchaserSpendSummary.mehraan.buy)}</strong>
                            </div>
                            <div>
                                <span style={{ color: 'var(--color-text-tertiary)', display: 'block', fontSize: '11px' }}>Prep Expenses</span>
                                <strong>{fmt(purchaserSpendSummary.mehraan.prep)}</strong>
                            </div>
                            <div>
                                <span style={{ color: 'var(--color-text-tertiary)', display: 'block', fontSize: '11px' }}>General Overheads</span>
                                <strong>{fmt(purchaserSpendSummary.mehraan.general)}</strong>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* KPI Grid with Detailed Calculation Explanations */}
            <section className="ba-kpi-grid">
                <KPICard
                    label="Total Sales Revenue"
                    value={fmt(kpis.totalRevenue)}
                    subtitle="From completed vehicle sales"
                    formula="Sum of cash selling prices for all vehicles sold within the selected period."
                    color={GREEN}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>}
                />

                <KPICard
                    label="Gross Sales Profit"
                    value={fmt(kpis.grossProfit)}
                    subtitle="Revenue minus vehicle buying cost"
                    formula="Total Sales Revenue minus Purchase Buying Cost of Sold Vehicles (Revenue - COGS)."
                    color={GREEN_DARK}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>}
                />

                <KPICard
                    label="Net Profit"
                    value={fmt(kpis.totalNetProfit)}
                    subtitle="After prep costs, VAT & overheads"
                    formula="Gross Sales Profit minus Sold Vehicle Expenses, Net Output VAT liability, and General Business Overheads."
                    color={kpis.totalNetProfit >= 0 ? GREEN : RED}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>}
                />

                <KPICard
                    label="Current Stock Capital Cost"
                    value={fmt(kpis.currentStockCapital)}
                    subtitle={`${kpis.inStockCount} available vehicles in inventory`}
                    formula="Total purchase / acquisition cost invested in vehicles currently in stock and available for sale."
                    color={ORANGE}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /></svg>}
                />

                <KPICard
                    label="Sold Cars Expenses Only"
                    value={fmt(kpis.soldVehiclesExpenses)}
                    subtitle="Prep & workshop costs for sold cars"
                    formula="Total workshop, MOT, repairs, valeting, transport & tyre costs incurred strictly on sold vehicles."
                    color={AMBER}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg>}
                />

                <KPICard
                    label="In-Stock Vehicles Expenses"
                    value={fmt(kpis.inStockVehiclesExpenses)}
                    subtitle="Prep & workshop costs for stock"
                    formula="Total prep, MOT, transport & refurbishment costs invested in vehicles currently available in stock."
                    color={CYAN}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>}
                />

                <KPICard
                    label="General Business Expenses"
                    value={fmt(kpis.totalGeneralExpenses)}
                    subtitle="Operational overheads"
                    formula="Sum of operational business expenses (Rent, Utilities, Software, Advertising, Salaries, Admin)."
                    color={PINK}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="21" x2="9" y2="9" /></svg>}
                />

                <KPICard
                    label="Total Combined Expenses"
                    value={fmt(kpis.totalExpenses)}
                    subtitle="Buying + Vehicle + General"
                    formula="Sum of Purchase Buying Cost of Sold Cars + All Gross Vehicle Prep Costs + General Overheads."
                    color={RED}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6" /><polyline points="17 18 23 18 23 12" /></svg>}
                />

                <KPICard
                    label="Vehicles Sold"
                    value={kpis.vehiclesSold}
                    subtitle={`${kpis.inStockCount} currently in stock`}
                    formula="Total count of completed vehicle sales transactions recorded in the selected time period."
                    color={PURPLE}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="3" width="15" height="13" /><polygon points="16 8 20 8 23 11 23 16 16 16 16 8" /><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="18.5" r="2.5" /></svg>}
                />

                <KPICard
                    label="Avg Profit / Vehicle"
                    value={fmt(kpis.avgProfitPerVehicle)}
                    subtitle="Sold vehicles average"
                    formula="Net Profit from vehicle sales divided by total number of vehicles sold (Net Profit ÷ Vehicles Sold)."
                    color={GREEN}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>}
                />

                <KPICard
                    label="Total Output VAT"
                    value={fmt(kpis.totalOutputVat)}
                    subtitle={`Margin (${fmt(kpis.totalOutputVatMargin)}) + Comm (${fmt(kpis.totalOutputVatCommercial)})`}
                    formula="Sum of VAT Margin Output (1/6th of gross profit margin) + Commercial VAT Output (20% of sale price)."
                    color={CYAN}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>}
                />

                <KPICard
                    label="Input VAT Reclaimed"
                    value={fmt(kpis.totalReclaimableVehicleVat)}
                    subtitle="Reclaimable expense VAT"
                    formula="Total 20% VAT reclaimed on qualifying workshop, repair & vehicle expense purchase invoices."
                    color={GREEN}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>}
                />

                <KPICard
                    label="Net VAT Payable to HMRC"
                    value={fmt(kpis.netVatPayable)}
                    subtitle="Output VAT minus Input VAT"
                    formula="Total Output VAT liability minus Reclaimable Input VAT (Output VAT - Input VAT)."
                    color={kpis.netVatPayable >= 0 ? AMBER : GREEN}
                    icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>}
                />
            </section>

            {/* VAT Compliance Summary Banner */}
            <section className="ba-vat-summary">
                <div className="ba-vat-summary__title">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                    <span>HMRC VAT Liability & Reclaim Summary</span>
                </div>
                <div className="ba-vat-summary__grid">
                    <div className="ba-vat-summary__item">
                        <span>VAT Margin Output (1/6 Profit)</span>
                        <strong>{fmt(kpis.totalOutputVatMargin)}</strong>
                    </div>
                    <div className="ba-vat-summary__item">
                        <span>VAT Commercial Output (20% Sale)</span>
                        <strong>{fmt(kpis.totalOutputVatCommercial)}</strong>
                    </div>
                    <div className="ba-vat-summary__item">
                        <span>Input VAT Reclaimable</span>
                        <strong style={{ color: '#55A01F' }}>-{fmt(kpis.totalReclaimableVehicleVat)}</strong>
                    </div>
                    <div className="ba-vat-summary__item ba-vat-summary__item--highlight">
                        <span>Net VAT Liability</span>
                        <strong style={{ color: kpis.netVatPayable >= 0 ? '#f59e0b' : '#55A01F' }}>{fmt(kpis.netVatPayable)}</strong>
                    </div>
                </div>
            </section>

            {/* Charts Row 1 */}
            <div className="ba-charts-row">
                <div className="ba-chart-card ba-chart-card--wide">
                    <div className="ba-chart-header">
                        <h3>Revenue vs. Total Expenses — Dynamic Trend</h3>
                    </div>
                    <div className="ba-chart-legend">
                        <span className="ba-legend-dot" style={{ background: GREEN }} /> Revenue
                        <span className="ba-legend-dot" style={{ background: RED }} /> Total Expenses
                        <span className="ba-legend-dot" style={{ background: ORANGE }} /> Net Profit
                    </div>
                    <div className="ba-chart-wrap">
                        <Line
                            data={{
                                labels: monthlyChartData.labels,
                                datasets: [
                                    {
                                        label: 'Revenue',
                                        data: monthlyChartData.revenues,
                                        borderColor: GREEN,
                                        backgroundColor: GREEN_LIGHT,
                                        fill: true,
                                        tension: 0.4,
                                        pointRadius: 4,
                                        pointHoverRadius: 6,
                                        borderWidth: 2.5,
                                    },
                                    {
                                        label: 'Total Expenses',
                                        data: monthlyChartData.totalExp,
                                        borderColor: RED,
                                        backgroundColor: 'rgba(239,68,68,0.06)',
                                        fill: true,
                                        tension: 0.4,
                                        pointRadius: 4,
                                        pointHoverRadius: 6,
                                        borderWidth: 2,
                                    },
                                    {
                                        label: 'Net Profit',
                                        data: monthlyChartData.profits,
                                        borderColor: ORANGE,
                                        backgroundColor: 'transparent',
                                        tension: 0.4,
                                        pointRadius: 4,
                                        pointHoverRadius: 6,
                                        borderWidth: 2,
                                        borderDash: [5, 4],
                                    }
                                ]
                            }}
                            options={{
                                ...chartDefaults,
                                plugins: {
                                    ...chartDefaults.plugins,
                                    legend: { display: false },
                                    tooltip: {
                                        ...chartDefaults.plugins.tooltip,
                                        callbacks: {
                                            label: (ctx) => ` ${ctx.dataset.label}: ${fmtFull(ctx.raw)}`
                                        }
                                    }
                                }
                            }}
                        />
                    </div>
                </div>

                <div className="ba-chart-card">
                    <div className="ba-chart-header">
                        <h3>Monthly Profitability Trend</h3>
                    </div>
                    <div className="ba-chart-wrap">
                        <Bar
                            data={{
                                labels: monthlyChartData.labels,
                                datasets: [{
                                    data: monthlyChartData.profits,
                                    backgroundColor: monthlyChartData.profits.map(v => v >= 0 ? GREEN : RED),
                                    borderRadius: 6,
                                    borderSkipped: false,
                                }]
                            }}
                            options={chartDefaults}
                        />
                    </div>
                </div>
            </div>

            {/* Charts Row 2 */}
            <div className="ba-charts-row ba-charts-row--3col">
                <div className="ba-chart-card">
                    <div className="ba-chart-header">
                        <h3>Vehicle Expense Types</h3>
                    </div>
                    {vehicleExpBreakdown.length > 0 ? (
                        <>
                            <div className="ba-chart-wrap ba-chart-wrap--donut">
                                <Doughnut
                                    data={{
                                        labels: vehicleExpBreakdown.map(([k]) => k),
                                        datasets: [{
                                            data: vehicleExpBreakdown.map(([, v]) => v),
                                            backgroundColor: DONUT_COLORS,
                                            borderWidth: 2,
                                            borderColor: '#fff',
                                            hoverOffset: 6,
                                        }]
                                    }}
                                    options={{
                                        responsive: true,
                                        maintainAspectRatio: false,
                                        cutout: '65%',
                                        plugins: {
                                            legend: { display: false },
                                            tooltip: {
                                                ...chartDefaults.plugins.tooltip,
                                                callbacks: { label: (ctx) => ` ${ctx.label}: ${fmtFull(ctx.raw)}` }
                                            }
                                        }
                                    }}
                                />
                            </div>
                            <div className="ba-donut-legend">
                                {vehicleExpBreakdown.map(([cat, amt], i) => (
                                    <div key={cat} className="ba-donut-legend-item">
                                        <span className="ba-donut-dot" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                                        <span className="ba-donut-label">{cat}</span>
                                        <span className="ba-donut-value">{fmt(amt)}</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="ba-chart-empty">No vehicle expense data for selected filters</div>
                    )}
                </div>

                <div className="ba-chart-card">
                    <div className="ba-chart-header">
                        <h3>General Expense Categories</h3>
                    </div>
                    {genExpBreakdown.length > 0 ? (
                        <>
                            <div className="ba-chart-wrap ba-chart-wrap--donut">
                                <Doughnut
                                    data={{
                                        labels: genExpBreakdown.map(([k]) => k),
                                        datasets: [{
                                            data: genExpBreakdown.map(([, v]) => v),
                                            backgroundColor: DONUT_COLORS.map((c, i) => DONUT_COLORS[(i + 2) % DONUT_COLORS.length]),
                                            borderWidth: 2,
                                            borderColor: '#fff',
                                            hoverOffset: 6,
                                        }]
                                    }}
                                    options={{
                                        responsive: true,
                                        maintainAspectRatio: false,
                                        cutout: '65%',
                                        plugins: {
                                            legend: { display: false },
                                            tooltip: {
                                                ...chartDefaults.plugins.tooltip,
                                                callbacks: { label: (ctx) => ` ${ctx.label}: ${fmtFull(ctx.raw)}` }
                                            }
                                        }
                                    }}
                                />
                            </div>
                            <div className="ba-donut-legend">
                                {genExpBreakdown.map(([cat, amt], i) => (
                                    <div key={cat} className="ba-donut-legend-item">
                                        <span className="ba-donut-dot" style={{ background: DONUT_COLORS[(i + 2) % DONUT_COLORS.length] }} />
                                        <span className="ba-donut-label">{cat}</span>
                                        <span className="ba-donut-value">{fmt(amt)}</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className="ba-chart-empty">No general expense data for selected filters</div>
                    )}
                </div>

                <div className="ba-chart-card">
                    <div className="ba-chart-header">
                        <h3>VAT Analysis (Output vs Input)</h3>
                    </div>
                    <div className="ba-chart-wrap">
                        <Bar
                            data={{
                                labels: ['VAT Margin\nOutput', 'Commercial\nOutput', 'Input VAT\nReclaimed'],
                                datasets: [{
                                    data: [kpis.totalOutputVatMargin, kpis.totalOutputVatCommercial, kpis.totalReclaimableVehicleVat],
                                    backgroundColor: [CYAN, ORANGE, GREEN],
                                    borderRadius: 8,
                                    borderSkipped: false,
                                }]
                            }}
                            options={chartDefaults}
                        />
                    </div>
                </div>
            </div>

            {/* Top Profitable Vehicles Table */}
            <div className="ba-table-card">
                <div className="ba-table-header">
                    <h3>Most Profitable Vehicles ({filteredVehicle.filter(r => r.status === 'Sold' || r.status === 'sold').length} Sold)</h3>
                </div>
                {topVehicles.length === 0 ? (
                    <div className="ba-chart-empty">No sold vehicles match your filter criteria.</div>
                ) : (
                    <div className="ba-table-wrap">
                        <table className="ba-table">
                            <thead>
                                <tr>
                                    <th>Vehicle</th>
                                    <th>Registration</th>
                                    <th>VAT Scheme</th>
                                    <th className="ba-th--right">Buying Price</th>
                                    <th className="ba-th--right">Expenses</th>
                                    <th className="ba-th--right">Selling Price</th>
                                    <th className="ba-th--right">Output VAT</th>
                                    <th className="ba-th--right">Net Profit</th>
                                </tr>
                            </thead>
                            <tbody>
                                {topVehicles.map(r => {
                                    const normMake = normalizeMake(r.make);
                                    const grossExp = (r.expenses || []).reduce((s, e) => s + parseFloat(e.grossAmount ?? (e.calculateVat ? parseFloat(e.amount) * 1.20 : e.amount)), 0);
                                    const netExp = (r.expenses || []).reduce((s, e) => s + parseFloat(e.netAmount ?? e.amount ?? 0), 0);
                                    const selling = parseFloat(r.selling_price || 0);
                                    const buying = parseFloat(r.buying_price || 0);
                                    const scheme = r.vat_scheme || 'VAT Margin';

                                    let outVat = 0;
                                    if (scheme === 'VAT Commercial') {
                                        outVat = selling * 0.20;
                                    } else {
                                        const margin = selling - buying - netExp;
                                        outVat = margin > 0 ? margin * (1 / 6) : 0;
                                    }

                                    const netProfit = selling - buying - netExp - outVat;

                                    return (
                                        <tr key={r.id}>
                                            <td><strong>{normMake} {r.model}</strong></td>
                                            <td><span className="ba-reg-badge">{r.registration || '—'}</span></td>
                                            <td><span className="ba-scheme-tag">{scheme}</span></td>
                                            <td className="ba-td--right">{fmt(buying)}</td>
                                            <td className="ba-td--right">{fmt(grossExp)}</td>
                                            <td className="ba-td--right">{fmt(selling)}</td>
                                            <td className="ba-td--right" style={{ color: '#ef4444' }}>{fmt(outVat)}</td>
                                            <td className="ba-td--right">
                                                <span className={`ba-pl-badge ${netProfit >= 0 ? 'ba-pl-badge--profit' : 'ba-pl-badge--loss'}`}>
                                                    {netProfit >= 0 ? '+' : ''}{fmt(netProfit)}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Sales Channel & Lead Source Analytics */}
            <div className="ba-table-card" style={{ marginTop: '24px' }}>
                <div className="ba-table-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                        <h3>Lead Source Performance ({leadSourceAnalytics.totalSoldWithSource} Vehicles Tracked)</h3>
                        <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Sales volume by advertising channel</span>
                    </div>
                    {leadSourceAnalytics.avgAutotraderDays !== null && (
                        <div style={{ background: 'var(--color-accent)', color: '#ffffff', padding: '6px 14px', borderRadius: '8px', fontSize: '13px', fontWeight: 'bold' }}>
                            ⏱️ Auto Trader Avg Duration: {leadSourceAnalytics.avgAutotraderDays} days
                        </div>
                    )}
                </div>
                {leadSourceAnalytics.entries.length === 0 ? (
                    <div className="ba-chart-empty">No sold vehicle lead sources recorded yet. Mark vehicles as Sold in Manage Inventory to track lead channel performance.</div>
                ) : (
                    <div className="ba-table-wrap">
                        <table className="ba-table">
                            <thead>
                                <tr>
                                    <th>Lead Channel</th>
                                    <th>Vehicles Sold</th>
                                    <th>Share of Total</th>
                                    {leadSourceAnalytics.avgAutotraderDays !== null && <th>Auto Trader Metrics</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {leadSourceAnalytics.entries.map(([source, count]) => {
                                    const pct = leadSourceAnalytics.totalSoldWithSource > 0 
                                        ? Math.round((count / leadSourceAnalytics.totalSoldWithSource) * 100) 
                                        : 0;
                                    return (
                                        <tr key={source}>
                                            <td><strong>📍 {source}</strong></td>
                                            <td>{count} vehicle{count === 1 ? '' : 's'}</td>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '160px' }}>
                                                    <div style={{ flex: 1, height: '8px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', overflow: 'hidden' }}>
                                                        <div style={{ width: `${pct}%`, height: '100%', background: '#55A01F', borderRadius: '4px' }} />
                                                    </div>
                                                    <span style={{ fontSize: '12px', fontWeight: 'bold', width: '36px' }}>{pct}%</span>
                                                </div>
                                            </td>
                                            {leadSourceAnalytics.avgAutotraderDays !== null && (
                                                <td>
                                                    {source === 'Auto Trader' ? (
                                                        <span style={{ color: '#55A01F', fontWeight: 'bold', fontSize: '13px' }}>
                                                            {leadSourceAnalytics.avgAutotraderDays} days avg duration ({leadSourceAnalytics.autotraderCount} sales)
                                                        </span>
                                                    ) : (
                                                        <span style={{ opacity: 0.4 }}>—</span>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
