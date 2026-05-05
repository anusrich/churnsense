require('dotenv').config();
const express = require('express');
const path = require('path');
const fetch = require('node-fetch');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { mode, data } = req.body;

    let prompt = '';

    if (mode === 'app') {
      const benchmarks = {
        'Food Delivery': { d1: 35, d7: 18, d30: 8 },
        'Fintech': { d1: 42, d7: 22, d30: 10 },
        'Social': { d1: 40, d7: 20, d30: 9 },
        'Productivity': { d1: 30, d7: 15, d30: 6 },
        'Gaming': { d1: 38, d7: 16, d30: 7 },
        'E-commerce': { d1: 32, d7: 14, d30: 5 }
      };

      const bench = benchmarks[data.category] || benchmarks['Productivity'];

      prompt = `You are a senior mobile PM analyzing app retention data.

App: ${data.appName} (${data.category})
Acquisition Channel: ${data.channel}
Average Session Length: ${data.sessionLength} seconds
Onboarding Steps: ${data.onboardingSteps}
Biggest Drop-off Step: Step ${data.dropoffStep}

ACTUAL RETENTION vs INDUSTRY BENCHMARK:
Day 1: ${data.d1}% (benchmark: ${bench.d1}%) → ${data.d1 >= bench.d1 ? 'ABOVE' : 'BELOW'} benchmark by ${Math.abs(data.d1 - bench.d1)}%
Day 3: ${data.d3}% 
Day 7: ${data.d7}% (benchmark: ${bench.d7}%) → ${data.d7 >= bench.d7 ? 'ABOVE' : 'BELOW'} benchmark by ${Math.abs(data.d7 - bench.d7)}%
Day 14: ${data.d14}%
Day 30: ${data.d30}% (benchmark: ${bench.d30}%) → ${data.d30 >= bench.d30 ? 'ABOVE' : 'BELOW'} benchmark by ${Math.abs(data.d30 - bench.d30)}%

Respond in this EXACT JSON format:
{
  "healthScore": <number 0-100>,
  "executiveSummary": "<one powerful sentence>",
  "biggestDropoff": "<which stage has worst drop and why>",
  "rootCauses": [
    {"cause": "<cause 1>", "confidence": "<High/Medium/Low>", "explanation": "<2 sentences>"},
    {"cause": "<cause 2>", "confidence": "<High/Medium/Low>", "explanation": "<2 sentences>"},
    {"cause": "<cause 3>", "confidence": "<High/Medium/Low>", "explanation": "<2 sentences>"}
  ],
  "recommendations": [
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<e.g. +8% D1 retention>", "effort": "<Low/Medium/High>"},
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<expected lift>", "effort": "<Low/Medium/High>"},
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<expected lift>", "effort": "<Low/Medium/High>"},
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<expected lift>", "effort": "<Low/Medium/High>"},
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<expected lift>", "effort": "<Low/Medium/High>"}
  ]
}`;

    } else {
      prompt = `You are a senior university enrollment PM analyzing student retention data.

Institution: ${data.universityName}
Competing Universities: ${data.competitors}
Average Scholarship Offered: $${data.scholarship}
International Student %: ${data.internationalPct}%

ADMISSIONS FUNNEL:
Applications Received: ${data.applications}
Admitted: ${data.admitted} (${Math.round(data.admitted/data.applications*100)}% admit rate — benchmark: 45-65%)
Paid Deposit: ${data.deposits} (${Math.round(data.deposits/data.admitted*100)}% yield rate — benchmark: 25-40%)
Actually Enrolled: ${data.enrolled} (${Math.round(data.enrolled/data.deposits*100)}% deposit-to-enroll — benchmark: 75-85%)
Completed Year 1: ${data.year1} (${Math.round(data.year1/data.enrolled*100)}% Year 1 retention — benchmark: 80-90%)

Respond in this EXACT JSON format:
{
  "healthScore": <number 0-100>,
  "executiveSummary": "<one powerful sentence>",
  "biggestDropoff": "<which stage has worst drop and why>",
  "rootCauses": [
    {"cause": "<cause 1>", "confidence": "<High/Medium/Low>", "explanation": "<2 sentences>"},
    {"cause": "<cause 2>", "confidence": "<High/Medium/Low>", "explanation": "<2 sentences>"},
    {"cause": "<cause 3>", "confidence": "<High/Medium/Low>", "explanation": "<2 sentences>"}
  ],
  "recommendations": [
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<e.g. +5% yield rate>", "effort": "<Low/Medium/High>"},
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<expected lift>", "effort": "<Low/Medium/High>"},
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<expected lift>", "effort": "<Low/Medium/High>"},
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<expected lift>", "effort": "<Low/Medium/High>"},
    {"action": "<specific action>", "impact": "<High/Medium/Low>", "expectedLift": "<expected lift>", "effort": "<Low/Medium/High>"}
  ]
}`;
    }

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          max_tokens: 1500,
          messages: [
            {
              role: 'user',
              content: prompt + '\n\nRespond ONLY with valid JSON. No markdown, no backticks, no explanation.'
            }
          ]
        })
      }
    );

    const groqData = await response.json();
    console.log('Groq response:', JSON.stringify(groqData));

    if (!groqData.choices || !groqData.choices[0]) {
      throw new Error('Invalid Groq response: ' + JSON.stringify(groqData));
    }
    
    const content = groqData.choices[0].message.content.trim();    const analysis = JSON.parse(content);
    res.json({ success: true, analysis });

  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`ChurnSense running on port ${PORT}`));