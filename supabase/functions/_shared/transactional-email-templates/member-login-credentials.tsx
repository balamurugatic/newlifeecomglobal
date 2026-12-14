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
  member_name?: string
  member_id?: string
  password?: string
  login_url?: string
}

const LOGO_URL = 'https://rhqhbcmbxbyfljmugcvr.supabase.co/storage/v1/object/public/site-content/email%2Fnewlife-logo.png'
const DEFAULT_LOGIN_URL = 'https://newlifeecom.shop/login'

const Email = ({ member_name, member_id, password, login_url }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Your NEWLIFE login credentials are ready</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={logoSection}>
          <Img src={LOGO_URL} width="112" height="112" alt="NEWLIFE GLOBAL" style={logo} />
        </Section>
        <Section style={header}>
          <Heading style={heading}>🔐 NEWLIFE – YOUR LOGIN CREDENTIALS</Heading>
          <Text style={headerText}>A separate, secure follow-up to your welcome message</Text>
        </Section>
        <Section style={accent} />
        <Section style={content}>
          <Text style={paragraph}>Hi {member_name || 'NEWLIFE Member'},</Text>
          <Text style={paragraph}>Your NEWLIFE account login details are ready.</Text>
          <Section style={credentialCard}>
            <Row>
              <Column style={label}>🆔 Member ID</Column>
              <Column style={value}>{member_id || '-'}</Column>
            </Row>
            <Hr style={cardHr} />
            <Row>
              <Column style={label}>🔑 Password</Column>
              <Column style={passwordValue}>{password || '-'}</Column>
            </Row>
            <Hr style={cardHr} />
            <Row>
              <Column style={label}>🌐 Login</Column>
              <Column style={value}>{login_url || DEFAULT_LOGIN_URL}</Column>
            </Row>
          </Section>
          <Section style={buttonSection}>
            <Button href={login_url || DEFAULT_LOGIN_URL} style={button}>
              Open Login Portal
            </Button>
          </Section>
          <Text style={security}>
            Please keep your login credentials secure. This is a temporary password; you must choose a new password when you first sign in.
          </Text>
          <Text style={signature}>Welcome to NEWLIFE GLOBAL!</Text>
        </Section>
        <Section style={footer}>
          <Text style={footerBrand}>NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED</Text>
          <Text style={footerText}>Never share this email or your password with anyone.</Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'NEWLIFE – Your Login Credentials',
  displayName: 'Member Login Credentials',
  previewData: {
    member_name: 'Jane',
    member_id: 'NL000000',
    password: 'PreviewOnly123!',
    login_url: DEFAULT_LOGIN_URL,
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Arial, Helvetica, sans-serif', margin: '0', padding: '0' }
const container = { width: '100%', maxWidth: '600px', margin: '0 auto', border: '1px solid #dfe7e3', backgroundColor: '#ffffff' }
const logoSection = { backgroundColor: '#ffffff', padding: '20px 24px 12px', textAlign: 'center' as const }
const logo = { display: 'inline-block', objectFit: 'contain' as const }
const header = { backgroundColor: '#123c69', padding: '24px 28px', textAlign: 'center' as const }
const heading = { margin: '0', color: '#ffffff', fontSize: '21px', lineHeight: '30px', fontWeight: '700' }
const headerText = { margin: '8px 0 0', color: '#d8eadf', fontSize: '13px', lineHeight: '20px' }
const accent = { height: '5px', backgroundColor: '#d4a72c' }
const content = { padding: '28px 30px 24px' }
const paragraph = { margin: '0 0 14px', color: '#1f2937', fontSize: '15px', lineHeight: '24px' }
const credentialCard = { marginTop: '22px', padding: '16px 18px', backgroundColor: '#f4f9f5', border: '1px solid #cfe3d4', borderRadius: '8px' }
const label = { color: '#425466', fontSize: '13px', lineHeight: '20px' }
const value = { color: '#123c69', fontSize: '13px', lineHeight: '20px', fontWeight: '600', textAlign: 'right' as const, wordBreak: 'break-word' as const }
const passwordValue = { ...value, color: '#0f5132', fontFamily: 'monospace', fontSize: '15px', fontWeight: '700' }
const cardHr = { borderColor: '#dce9df', margin: '9px 0' }
const buttonSection = { padding: '26px 0 8px', textAlign: 'center' as const }
const button = { backgroundColor: '#0f5132', borderRadius: '6px', color: '#ffffff', display: 'inline-block', fontSize: '14px', fontWeight: '700', padding: '13px 30px', textDecoration: 'none' }
const security = { margin: '22px 0 18px', color: '#7a4d00', backgroundColor: '#fff8e6', border: '1px solid #ead79b', borderRadius: '6px', padding: '12px 14px', fontSize: '12px', lineHeight: '20px' }
const signature = { margin: '0', color: '#0f5132', fontSize: '14px', textAlign: 'center' as const, fontWeight: '700' }
const footer = { backgroundColor: '#f7f9fb', borderTop: '1px solid #e5eaf0', padding: '18px 28px 22px', textAlign: 'center' as const }
const footerBrand = { margin: '0', color: '#123c69', fontSize: '11px', lineHeight: '17px', fontWeight: '700' }
const footerText = { margin: '5px 0 0', color: '#5f6b7a', fontSize: '11px', lineHeight: '17px' }
