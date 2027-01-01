package trial;

import com.sparrowwallet.drongo.psbt.PSBT;
import com.sparrowwallet.hummingbird.ResultType;
import com.sparrowwallet.hummingbird.URDecoder;
import com.sparrowwallet.hummingbird.UREncoder;
import com.sparrowwallet.hummingbird.registry.CryptoPSBT;
import org.bouncycastle.util.encoders.Hex;
import org.teavm.jso.JSExport;

/** What the trial page calls. PSBTs cross the JavaScript boundary as hex. */
public class Core {
    private static final int MIN_FRAGMENT_LENGTH = 10;
    private static URDecoder decoder = new URDecoder();

    /** The fountain parts of one full cycle, one per line, in upper case for alphanumeric QR codes. */
    @JSExport
    public static String encode(String psbt, int maxFragmentLength) {
        UREncoder encoder = new UREncoder(new CryptoPSBT(Hex.decode(psbt)).toUR(), maxFragmentLength, MIN_FRAGMENT_LENGTH, 0);
        StringBuilder parts = new StringBuilder();
        do {
            if (parts.length() > 0) parts.append('\n');
            parts.append(encoder.nextPart().toUpperCase());
        } while (!encoder.isComplete());
        return parts.toString();
    }

    @JSExport
    public static void reset() {
        decoder = new URDecoder();
    }

    /** Returns the PSBT once enough parts have been received, and an empty string until then. */
    @JSExport
    public static String receive(String part) throws Exception {
        decoder.receivePart(part);
        URDecoder.Result result = decoder.getResult();
        if (result == null) return "";
        reset();
        if (result.type != ResultType.SUCCESS) throw new IllegalArgumentException(result.error);
        if (!(result.ur.decodeFromRegistry() instanceof CryptoPSBT psbt)) throw new IllegalArgumentException("not a PSBT: " + result.ur.getType());
        return Hex.toHexString(psbt.getPsbt());
    }

    @JSExport
    public static int percent() {
        return (int) (decoder.getEstimatedPercentComplete() * 100);
    }

    /** Merges the signatures into the wallet's own PSBT. Throws unless they belong to this transaction and verify. */
    @JSExport
    public static String combine(String unsigned, String signed) throws Exception {
        // Signers may leave out what the wallet already has, so as in Sparrow the signatures are verified after merging
        PSBT mine = new PSBT(Hex.decode(unsigned)), theirs = new PSBT(Hex.decode(signed), false);
        if (!mine.matches(theirs)) throw new IllegalArgumentException("the signed PSBT is for another transaction");
        mine.combine(theirs);
        mine.verifySignatures();
        if (!mine.isSigned()) throw new IllegalArgumentException("the PSBT is not fully signed");
        return Hex.toHexString(mine.serialize());
    }

    public static void main(String[] args) {
    }
}
