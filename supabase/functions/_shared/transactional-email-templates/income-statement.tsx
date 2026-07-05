/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import {
  Body, Container, Head, Heading, Html, Preview, Section, Text, Button, Hr, Row, Column,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  memberName?: string
  memberCode?: string
  periodLabel?: string
  reportType?: 'Weekly' | 'Monthly'
  directIncome?: string
  pairIncome?: string
  teamIncome?: string
  totalIncome?: string
  dashboardUrl?: string
}

const Email = ({
  memberName = 'Member',
  memberCode = '',
  periodLabel = '',
  reportType = 'Weekly',
  directIncome = '₹0',
  pairIncome = '₹0',
  teamIncome = '₹0',
  totalIncome = '₹0',
  dashboardUrl = 'https://newlifeecom.shop',
}: Props) => (
  <Html lang="en">
    <Head />
    <Preview>{`Your ${reportType} Income Statement — ${periodLabel}`}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Heading style={h1}>NEWLIFE GLOBAL</Heading>
          <Text style={tagline}>Your Growth Is Our Mission</Text>
        </Section>

        <Section style={body}>
          <Heading as="h2" style={h2}>{reportType} Income Statement</Heading>
          <Text style={p}>Dear {memberName},</Text>
          <Text style={p}>
            Please find your {reportType.toLowerCase()} income summary below for the period{' '}
            <strong>{periodLabel}</strong>.
          </Text>

          {memberCode && (
            <Text style={meta}>Member ID: <strong>{memberCode}</strong></Text>
          )}

          <Section style={card}>
            <Row><Column style={label}>Direct Referral</Column><Column style={value}>{directIncome}</Column></Row>
            <Hr style={hr} />
            <Row><Column style={label}>Pair Matching</Column><Column style={value}>{pairIncome}</Column></Row>
            <Hr style={hr} />
            <Row><Column style={label}>Team Development</Column><Column style={value}>{teamIncome}</Column></Row>
            <Hr style={hrStrong} />
            <Row><Column style={labelTotal}>Total Earned</Column><Column style={valueTotal}>{totalIncome}</Column></Row>
          </Section>

          <Section style={{ textAlign: 'center', marginTop: '28px' }}>
            <Button href={dashboardUrl} style={button}>Download Full PDF Statement</Button>
          </Section>

          <Text style={footerText}>
            Log in to your dashboard for full transaction history, PDF/Excel downloads and more.
          </Text>
        </Section>

        <Hr style={hr} />
        <Text style={footerSmall}>
          NEWLIFE GLOBAL E-COMMERCE PVT LTD · System generated statement
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (d: Props) => `Your ${d.reportType || 'Weekly'} Income Statement — ${d.periodLabel || ''}`,
  displayName: 'Income Statement',
  previewData: {
    memberName: 'Rajesh Kumar',
    memberCode: 'NL10023',
    periodLabel: '21/06/2026 to 28/06/2026',
    reportType: 'Weekly',
    directIncome: '₹1,200',
    pairIncome: '₹3,500',
    teamIncome: '₹800',
    totalIncome: '₹5,500',
    dashboardUrl: 'https://newlifeecom.shop/dashboard/reports',
  },
} satisfies TemplateEntry<Props>

const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Arial, sans-serif' }
const container = { maxWidth: '600px', margin: '0 auto', padding: '20px' }
const header = { background: 'linear-gradient(135deg, #0f5132 0%, #198754 100%)', padding: '28px 24px', borderRadius: '12px 12px 0 0', textAlign: 'center' as const }
const h1 = { color: '#ffd700', fontSize: '26px', margin: '0', letterSpacing: '2px', fontWeight: 700 }
const tagline = { color: '#ffffff', fontSize: '12px', margin: '6px 0 0', letterSpacing: '1px' }
const body = { padding: '28px 24px', background: '#fafafa', borderRadius: '0 0 12px 12px' }
const h2 = { color: '#0f5132', fontSize: '20px', margin: '0 0 16px' }
const p = { color: '#333', fontSize: '15px', lineHeight: '1.6', margin: '8px 0' }
const meta = { color: '#555', fontSize: '13px', margin: '4px 0 16px' }
const card = { background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '18px 20px', marginTop: '18px' }
const label = { color: '#555', fontSize: '14px', padding: '6px 0' }
const value = { color: '#111', fontSize: '14px', fontWeight: 600, textAlign: 'right' as const, padding: '6px 0' }
const labelTotal = { color: '#0f5132', fontSize: '15px', fontWeight: 700, padding: '8px 0' }
const valueTotal = { color: '#0f5132', fontSize: '18px', fontWeight: 800, textAlign: 'right' as const, padding: '8px 0' }
const hr = { borderColor: '#eee', margin: '8px 0' }
const hrStrong = { borderColor: '#ffd700', margin: '10px 0' }
const button = { background: '#0f5132', color: '#ffd700', padding: '12px 28px', borderRadius: '8px', fontSize: '14px', fontWeight: 700, textDecoration: 'none', display: 'inline-block' }
const footerText = { color: '#666', fontSize: '13px', textAlign: 'center' as const, marginTop: '20px' }
const footerSmall = { color: '#999', fontSize: '11px', textAlign: 'center' as const, marginTop: '12px' }
