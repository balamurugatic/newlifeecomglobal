import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  subject?: string
  body?: string
  member_name?: string
  member_id?: string
  email?: string
  login_url?: string
  sponsor_id?: string
  registration_date?: string
  status?: string
}

const LOGO_URL = 'https://rhqhbcmbxbyfljmugcvr.supabase.co/storage/v1/object/public/site-content/email%2Fnewlife-logo.png'
const DEFAULT_LOGIN_URL = 'https://newlifeecom.shop/login'
const toLines = (value?: string) => String(value ?? '').split(/\r?\n/)

const Email = ({
  subject,
  body,
  member_name,
  member_id,
  email,
  login_url,
  sponsor_id,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{subject || 'Welcome to NEWLIFE GLOBAL – Your Journey Begins!'}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={logoSection}>
          <Img src={LOGO_URL} width="112" height="112" alt="NEWLIFE GLOBAL" style={logo} />
        </Section>
        <Section style={header}>
          <Heading style={heading}>🎉 WELCOME TO NEWLIFE GLOBAL! 🌍</Heading>
          <Text style={headerText}>Your NEWLIFE Distributor Account is now active</Text>
        </Section>
        <Section style={accent} />

        <Section style={content}>
          {toLines(body).map((line, index) => (
            <Text key={index} style={line.trim() ? paragraph : spacer}>
              {line.trim() ? line : '\u00A0'}
            </Text>
          ))}

          <Section style={accountCard}>
            <Row>
              <Column style={label}>Member ID</Column>
              <Column style={memberId}>{member_id || '-'}</Column>
            </Row>
            <Hr style={cardHr} />
            <Row>
              <Column style={label}>Email</Column>
              <Column style={value}>{email || '-'}</Column>
            </Row>
            <Hr style={cardHr} />
            <Row>
              <Column style={label}>Sponsor ID</Column>
              <Column style={value}>{sponsor_id || '-'}</Column>
            </Row>
          </Section>

          <Section style={buttonSection}>
            <Button href={login_url || DEFAULT_LOGIN_URL} style={button}>
              Open Login Portal
            </Button>
          </Section>

          <Text style={mission}>💚 Dream Big. Grow Together. Achieve More.</Text>
          <Text style={signature}>NEWLIFE GLOBAL</Text>
          <Text style={tagline}>Your Growth Is Our Mission. 🚀</Text>
        </Section>

        <Section style={footer}>
          <Text style={footerBrand}>NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED</Text>
          <Text style={footerText}>Official website: https://www.newlifeecom.com</Text>
          <Text style={note}>
            This welcome email was prepared for {member_name || 'you'} after Member ID activation.
            It never contains your password, OTP, PAN or Aadhaar number.
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Props) => data.subject || 'Welcome to NEWLIFE GLOBAL – Your Journey Begins!',
  displayName: 'New Member Welcome',
  previewData: {
    subject: 'Welcome to NEWLIFE GLOBAL – Your Journey Begins!',
    body:
      'Hi Jane!\n\nCongratulations! Your NEWLIFE Distributor Account has been successfully activated. 🚀\n\n' +
      '✨ Your journey towards Growth & Success starts here!',
    member_name: 'Jane',
    member_id: 'NL000000',
    email: 'jane@example.com',
    login_url: DEFAULT_LOGIN_URL,
    sponsor_id: 'NL136046200626',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: 'Inter, Arial, Helvetica, sans-serif',
  margin: '0',
  padding: '0',
}

const container = {
  width: '100%',
  maxWidth: '600px',
  margin: '0 auto',
  border: '1px solid #dfe7e3',
  backgroundColor: '#ffffff',
}

const logoSection = {
  backgroundColor: '#ffffff',
  padding: '20px 24px 12px',
  textAlign: 'center' as const,
}

const logo = {
  display: 'inline-block',
  objectFit: 'contain' as const,
}

const header = {
  backgroundColor: '#123c69',
  padding: '24px 28px',
  textAlign: 'center' as const,
}

const heading = {
  margin: '0',
  color: '#ffffff',
  fontSize: '22px',
  lineHeight: '30px',
  fontWeight: '700',
}

const headerText = {
  margin: '8px 0 0',
  color: '#d8eadf',
  fontSize: '13px',
  lineHeight: '20px',
}

const accent = {
  height: '5px',
  backgroundColor: '#2f7d32',
}

const content = {
  padding: '28px 30px 24px',
}

const paragraph = {
  margin: '0 0 14px',
  color: '#1f2937',
  fontSize: '15px',
  lineHeight: '24px',
  whiteSpace: 'pre-wrap' as const,
}

const spacer = {
  margin: '0 0 6px',
  color: '#ffffff',
  fontSize: '7px',
  lineHeight: '7px',
}

const accountCard = {
  marginTop: '22px',
  padding: '16px 18px',
  backgroundColor: '#f4f9f5',
  border: '1px solid #cfe3d4',
  borderRadius: '8px',
}

const label = {
  color: '#425466',
  fontSize: '13px',
  lineHeight: '20px',
}

const value = {
  color: '#123c69',
  fontSize: '13px',
  lineHeight: '20px',
  fontWeight: '600',
  textAlign: 'right' as const,
  wordBreak: 'break-word' as const,
}

const memberId = {
  ...value,
  color: '#0f5132',
  fontFamily: 'monospace',
  fontSize: '15px',
  fontWeight: '700',
}

const cardHr = {
  borderColor: '#dce9df',
  margin: '9px 0',
}

const buttonSection = {
  padding: '26px 0 8px',
  textAlign: 'center' as const,
}

const button = {
  backgroundColor: '#0f5132',
  borderRadius: '6px',
  color: '#ffffff',
  display: 'inline-block',
  fontSize: '14px',
  fontWeight: '700',
  padding: '13px 30px',
  textDecoration: 'none',
}

const mission = {
  margin: '22px 0 18px',
  color: '#123c69',
  fontSize: '14px',
  lineHeight: '22px',
  textAlign: 'center' as const,
  fontWeight: '600',
}

const signature = {
  margin: '0',
  color: '#0f5132',
  fontSize: '14px',
  textAlign: 'center' as const,
  fontWeight: '700',
}

const tagline = {
  margin: '4px 0 0',
  color: '#4b5563',
  fontSize: '12px',
  textAlign: 'center' as const,
  fontStyle: 'italic',
}

const footer = {
  backgroundColor: '#f7f9fb',
  borderTop: '1px solid #e5eaf0',
  padding: '18px 28px 22px',
  textAlign: 'center' as const,
}

const footerBrand = {
  margin: '0',
  color: '#123c69',
  fontSize: '11px',
  lineHeight: '17px',
  fontWeight: '700',
}

const footerText = {
  margin: '5px 0 0',
  color: '#5f6b7a',
  fontSize: '11px',
  lineHeight: '17px',
}

const note = {
  margin: '12px 0 0',
  color: '#7a8491',
  fontSize: '10px',
  lineHeight: '16px',
}
