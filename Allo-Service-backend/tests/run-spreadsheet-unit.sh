#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
passed=0
assertions=0

while IFS='~' read -r row filter label; do
    if result=$(./vendor/bin/phpunit --group=spreadsheet-unit --filter "$filter" --no-progress 2>&1); then
        count=$(printf '%s\n' "$result" | sed -n 's/^OK (1 test, \([0-9][0-9]*\) assertions*)$/\1/p')
        if [ -z "$count" ]; then
            printf 'Unexpected PHPUnit result for %s:\n%s\n' "$row" "$result" >&2
            exit 1
        fi
        noun=assertions
        [ "$count" -eq 1 ] && noun=assertion
        printf 'PASS %s (%s %s)\n' "$label" "$count" "$noun"
        passed=$((passed + 1))
        assertions=$((assertions + count))
    else
        printf 'FAIL %s\n%s\n' "$label" "$result" >&2
        exit 1
    fi
done <<'SPREADSHEET_ROWS'
U01~test_role_predicates_match_only_their_own_role~U01: User | isPrestataire() | PrestataireUserTest | test_role_predicates_match_only_their_own_role() - client, prestataire, admin
U02~test_unsupported_role_values_match_no_role_predicate~U02: User | isPrestataire() | PrestataireRoleInvalidValuesTest | test_unsupported_role_values_match_no_role_predicate() - missing, empty, unknown, wrong-case roles
U03~U03 User::prestataireProfile()~U03: User | prestataireProfile() | PrestataireModelContractTest | test_provider_relations_use_the_expected_models_and_foreign_keys()
U04~U04 User::offres()~U04: User | offres() | PrestataireModelContractTest | test_provider_relations_use_the_expected_models_and_foreign_keys()
U05~U05 User::prestataireConversations()~U05: User | prestataireConversations() | PrestataireModelContractTest | test_provider_relations_use_the_expected_models_and_foreign_keys()
U06~U06 PrestataireProfile::user()~U06: PrestataireProfile | user() | PrestataireModelContractTest | test_provider_relations_use_the_expected_models_and_foreign_keys()
U07~test_profile_rating_is_cast_to_two_decimal_places~U07: PrestataireProfile | getAttribute('rating_avg') | PrestataireModelContractTest | test_profile_rating_is_cast_to_two_decimal_places()
U08~test_profile_verification_flag_is_cast_to_boolean~U08: PrestataireProfile | getAttribute('is_verified') | PrestataireModelContractTest | test_profile_verification_flag_is_cast_to_boolean()
U09~U09 Demande::prestataire()~U09: Demande | prestataire() | PrestataireModelContractTest | test_provider_relations_use_the_expected_models_and_foreign_keys()
U10~U10 Offre::prestataire()~U10: Offre | prestataire() | PrestataireModelContractTest | test_provider_relations_use_the_expected_models_and_foreign_keys()
U11~U11 Avis::prestataire()~U11: Avis | prestataire() | PrestataireModelContractTest | test_provider_relations_use_the_expected_models_and_foreign_keys()
U12~U12 Conversation::prestataire()~U12: Conversation | prestataire() | PrestataireModelContractTest | test_provider_relations_use_the_expected_models_and_foreign_keys()
SPREADSHEET_ROWS

[ "$passed" -eq 12 ] || exit 1
printf '%s/12 unit tests passed (%s assertions)\n' "$passed" "$assertions"
