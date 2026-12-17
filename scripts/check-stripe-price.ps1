$ErrorActionPreference = 'Stop'
$priceId = (Read-Host 'Identifiant du tarif de test (price_...)').Trim()
if ($priceId -notmatch '^price_[a-zA-Z0-9]+$') {
    throw 'Identifiant attendu : price_ suivi de lettres et chiffres.'
}
$secureKey = Read-Host 'Cle API Stripe de TEST avec lecture des tarifs (saisie masquee)' -AsSecureString
$plainKey = [System.Net.NetworkCredential]::new('', $secureKey).Password
try {
    if ($plainKey -cnotmatch '^(rk|sk)_test_') {
        throw 'Cette verification accepte uniquement une cle secrete de test.'
    }
    try {
        $price = Invoke-RestMethod -Method Get -Uri ("https://api.stripe.com/v1/prices/" + $priceId) -Headers @{ Authorization = "Bearer $plainKey" }
    } catch {
        throw 'Lecture Stripe impossible. Verifiez la connexion, les droits de lecture et que la cle et le tarif appartiennent au meme environnement de test.'
    }
    if ($price.id -cne $priceId -or $price.livemode -ne $false -or $price.active -ne $true -or
        $price.currency -cne 'eur' -or $price.unit_amount_decimal -cne '1490' -or
        $price.billing_scheme -ne 'per_unit' -or $null -ne $price.transform_quantity -or
        $price.type -ne 'recurring' -or $price.recurring.interval -ne 'month' -or
        $price.recurring.interval_count -ne 1 -or $price.recurring.usage_type -ne 'licensed') {
        throw 'Tarif incorrect. Verifiez le mode test, le statut actif, le prix fixe de 14,90 EUR et la recurrence mensuelle.'
    }
    Write-Output 'Tarif Stripe de test valide : 14,90 EUR par mois.'
} finally {
    Remove-Variable plainKey
    $secureKey.Dispose()
}
