import { Document, Font, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import interRegular from '../fonts/Inter-Regular.ttf';
import interSemiBold from '../fonts/Inter-SemiBold.ttf';

// The PDF's built-in fonts have no ₹, so the receipt carries the website's own font.
const registerFonts = () =>
    Font.register({
        family: 'Inter',
        fonts: [
            { src: interRegular, fontWeight: 400 },
            { src: interSemiBold, fontWeight: 600 },
        ],
    });
registerFonts();

// Keep words whole. Only text too long for a column (no spaces at all) may be broken.
Font.registerHyphenationCallback((word) => (word.length > 24 ? word.match(/.{1,12}/g) : [word]));

const INK = '#1c2a21';
const MUTED = '#55615a';
const LINE = '#c9cfc3';
const FOREST = '#234b35';

const styles = StyleSheet.create({
    page: { paddingTop: 48, paddingHorizontal: 52, paddingBottom: 64, fontFamily: 'Inter', fontSize: 10.5, lineHeight: 1.5, color: INK, backgroundColor: '#fff' },
    title: { fontSize: 22, lineHeight: 1.2, fontWeight: 600, color: FOREST, paddingBottom: 12, borderBottomWidth: 1.5, borderBottomColor: FOREST },
    strong: { fontWeight: 600 },
    label: { fontSize: 9, color: MUTED, marginBottom: 3 },

    sum: { marginTop: 24, borderWidth: 1, borderColor: LINE, borderRadius: 4, paddingVertical: 16, paddingHorizontal: 18 },
    columns: { flexDirection: 'row', justifyContent: 'space-between' },
    column: { width: '47%' },
    amount: { fontSize: 26, lineHeight: 1.2, fontWeight: 600 },
    period: { fontSize: 12, fontWeight: 600, marginTop: 6 },
    words: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: LINE },

    intro: { marginTop: 24, fontSize: 11, lineHeight: 1.6 },
    section: { marginTop: 22 },
    name: { fontSize: 12, fontWeight: 600, marginBottom: 2 },

    signRow: { marginTop: 56, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    stamp: { width: 84, height: 96, borderWidth: 1, borderStyle: 'dashed', borderColor: MUTED, alignItems: 'center', justifyContent: 'center' },
    stampText: { fontSize: 9, color: MUTED, textAlign: 'center' },
    sign: { width: '47%', marginLeft: 'auto' },
    signLine: { borderTopWidth: 1, borderTopColor: INK, paddingTop: 6 },
    signDate: { marginTop: 24, flexDirection: 'row', alignItems: 'flex-end' },
    signDateLine: { flexGrow: 1, marginLeft: 6, borderBottomWidth: 1, borderBottomColor: INK },

    footer: { position: 'absolute', bottom: 30, left: 52, right: 52, paddingTop: 8, borderTopWidth: 1, borderTopColor: LINE, textAlign: 'center', fontSize: 8.5, color: MUTED },
});

// `receipt` comes from buildReceipt(). The preview on the page shows the same parts in the same order.
function RentReceiptDocument({ receipt }) {
    return (
        <Document title={`Rent receipt – ${receipt.tenantName}`} author={receipt.ownerName} creator="GreenAcre" producer="GreenAcre" language="en-IN">
            <Page size="A4" style={styles.page}>
                <Text style={styles.title}>Rent Receipt</Text>

                <View style={styles.sum}>
                    <View style={styles.columns}>
                        <View style={styles.column}>
                            <Text style={styles.label}>Amount received</Text>
                            <Text style={styles.amount}>{receipt.amount}</Text>
                        </View>
                        <View style={styles.column}>
                            <Text style={styles.label}>For the period</Text>
                            <Text style={styles.period}>{receipt.period}</Text>
                        </View>
                    </View>
                    <Text style={styles.words}>{receipt.amountWords}</Text>
                </View>

                <Text style={styles.intro}>
                    Received with thanks from <Text style={styles.strong}>{receipt.tenantName}</Text>, paid {receipt.paidBy}, as rent for the property below.
                </Text>

                <View style={styles.section}>
                    <Text style={styles.label}>Rented property</Text>
                    <Text>{receipt.rentedAddress}</Text>
                </View>

                <View style={[styles.section, styles.columns]}>
                    <View style={styles.column}>
                        <Text style={styles.label}>Landlord</Text>
                        <Text style={styles.name}>{receipt.ownerName}</Text>
                        <Text>{receipt.ownerAddress}</Text>
                        {receipt.ownerPan ? <Text>PAN: {receipt.ownerPan}</Text> : null}
                    </View>
                    <View style={styles.column}>
                        <Text style={styles.label}>Tenant</Text>
                        <Text style={styles.name}>{receipt.tenantName}</Text>
                    </View>
                </View>

                <View style={styles.signRow} wrap={false}>
                    {receipt.needsStamp ? (
                        <View style={styles.stamp}>
                            <Text style={styles.stampText}>Revenue{'\n'}stamp</Text>
                        </View>
                    ) : null}
                    <View style={styles.sign}>
                        <View style={styles.signLine}>
                            <Text style={styles.strong}>{receipt.ownerName}</Text>
                            <Text style={styles.label}>Landlord's signature</Text>
                        </View>
                        <View style={styles.signDate}>
                            <Text style={styles.label}>Date</Text>
                            <View style={styles.signDateLine} />
                        </View>
                    </View>
                </View>

                <Text style={styles.footer} fixed>
                    Made with the GreenAcre rent receipt tool
                </Text>
            </Page>
        </Document>
    );
}

export async function createReceiptPdf(receipt) {
    try {
        return await pdf(<RentReceiptDocument receipt={receipt} />).toBlob();
    } catch (err) {
        // A font that failed to load stays failed: register again so the next try can work.
        Font.clear();
        registerFonts();
        throw err;
    }
}
