/**
 * charts.js — Cashflow Chart.js & Financial Health Gauge
 */

const Charts = (() => {
  let cashflowInstance = null;

  function buildTimeBuckets(transactions, period) {
    const bucketCount = period === '7d' ? 7 : 6;
    const labels = [];
    const incomeData = new Array(bucketCount).fill(0);
    const expenseData = new Array(bucketCount).fill(0);
    const savingsData = new Array(bucketCount).fill(0);

    const now = new Date();

    if (period === '7d') {
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const bucketDates = [];
      for (let i = bucketCount - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        labels.push(dayNames[d.getDay()]);
        bucketDates.push(d.toISOString().split('T')[0]);
      }

      transactions.forEach((tx) => {
        const idx = bucketDates.indexOf(tx.date);
        if (idx !== -1) {
          if (tx.type === 'income') incomeData[idx] += tx.amount;
          else expenseData[idx] += tx.amount;
        }
      });
    } else {
      // Group into 6 chronological slices across the filtered transactions (or recent 6 weeks/months)
      const stepDays = period === '365d' || period === 'all' ? 60 : period === '90d' ? 15 : 5;
      for (let i = bucketCount - 1; i >= 0; i--) {
        const end = new Date(now);
        end.setDate(end.getDate() - i * stepDays);
        const start = new Date(end);
        start.setDate(start.getDate() - stepDays);

        const labelStr = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        labels.push(labelStr);

        transactions.forEach((tx) => {
          const txDate = new Date(tx.date + 'T12:00:00');
          if (txDate > start && txDate <= end) {
            if (tx.type === 'income') incomeData[bucketCount - 1 - i] += tx.amount;
            else expenseData[bucketCount - 1 - i] += tx.amount;
          }
        });
      }
    }

    for (let i = 0; i < bucketCount; i++) {
      savingsData[i] = Math.max(0, incomeData[i] - expenseData[i]);
    }

    return { labels, savingsData, incomeData, expenseData };
  }

  function renderCashflowChart(transactions, period) {
    const canvas = document.getElementById('cashflowChart');
    if (!canvas || typeof Chart === 'undefined') return;

    const { labels, savingsData, incomeData, expenseData } = buildTimeBuckets(transactions, period);
    const curr = Store.getCurrency();

    const data = {
      labels,
      datasets: [
        {
          label: 'Savings',
          data: savingsData.map((v) => +(v * curr.rate).toFixed(2)),
          backgroundColor: '#84CC16',
          borderRadius: 6,
          barPercentage: 0.62,
          categoryPercentage: 0.72,
        },
        {
          label: 'Income',
          data: incomeData.map((v) => +(v * curr.rate).toFixed(2)),
          backgroundColor: '#FACC15',
          borderRadius: 6,
          barPercentage: 0.62,
          categoryPercentage: 0.72,
        },
        {
          label: 'Expenses',
          data: expenseData.map((v) => +(v * curr.rate).toFixed(2)),
          backgroundColor: '#1E293B',
          borderRadius: 6,
          barPercentage: 0.62,
          categoryPercentage: 0.72,
        },
      ],
    };

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#14171A',
          titleColor: '#94A3B8',
          bodyColor: '#FFFFFF',
          padding: 12,
          cornerRadius: 12,
          displayColors: true,
          boxWidth: 8,
          boxHeight: 8,
          usePointStyle: true,
          callbacks: {
            label: (ctx) => {
              const val = Number(ctx.parsed.y || 0).toLocaleString('en-US', {
                maximumFractionDigits: 0,
              });
              return ` ${ctx.dataset.label}: ${curr.symbol}${val}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: '#64748B',
            font: { family: 'Plus Jakarta Sans', size: 11, weight: '600' },
          },
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: {
            color: 'rgba(226, 232, 240, 0.55)',
            drawTicks: false,
          },
          ticks: {
            color: '#94A3B8',
            font: { family: 'Plus Jakarta Sans', size: 11, weight: '500' },
            maxTicksLimit: 5,
            callback: (value) => {
              if (value >= 1000) return `${curr.symbol}${(value / 1000).toFixed(1)}k`;
              return `${curr.symbol}${value}`;
            },
          },
        },
      },
    };

    if (cashflowInstance) {
      cashflowInstance.data = data;
      cashflowInstance.options = options;
      cashflowInstance.update();
    } else {
      cashflowInstance = new Chart(canvas, {
        type: 'bar',
        data,
        options,
      });
    }
  }

  function updateHealthGauge(score, netAmountFormatted) {
    const arc = document.getElementById('healthGaugeArc');
    const scoreEl = document.getElementById('healthScoreValue');
    const labelEl = document.getElementById('healthScoreLabel');
    const amountEl = document.getElementById('financialHealthAmount');

    if (!arc || !scoreEl) return;

    const totalLength = 251.3;
    const clamped = Math.max(0, Math.min(100, score));
    const offset = totalLength - (clamped / 100) * totalLength;

    arc.style.strokeDashoffset = offset.toFixed(1);

    let stroke = '#84CC16';
    let statusText = 'Thriving';
    let textClass = 'text-limebrand-600';

    if (clamped < 45) {
      stroke = '#EF4444';
      statusText = 'Needs Attention';
      textClass = 'text-red-600';
    } else if (clamped < 70) {
      stroke = '#F59E0B';
      statusText = 'Balanced';
      textClass = 'text-amber-600';
    }

    arc.setAttribute('stroke', stroke);
    scoreEl.textContent = `${clamped}%`;
    labelEl.textContent = statusText;
    labelEl.className = `block text-[11px] font-semibold ${textClass}`;
    if (amountEl) amountEl.textContent = netAmountFormatted;
  }

  return {
    renderCashflowChart,
    updateHealthGauge,
  };
})();
